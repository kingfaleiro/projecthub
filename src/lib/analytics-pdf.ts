import {
  AnalyticsFilterState,
  CategoryComparisonDetail,
  FinancialPerformanceSummary,
  ProjectWithAnalytics,
  formatMonthKeyLabel,
} from "./analytics";
import {
  formatCurrency,
  formatCurrencyCompact,
  formatPercent,
} from "./format";
import { ProjectStatus } from "./types";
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

export type AnalyticsReportMode = "analytics" | "project";

export interface AnalyticsPdfReportOptions {
  mode: AnalyticsReportMode;
  summary: FinancialPerformanceSummary;
  filters: AnalyticsFilterState;
  selectedProjectName?: string | null;
  totalPortfolioProjectsCount: number;
  locale: PdfLocale;
  generatedAt?: Date;
}

export interface AnalyticsPdfReportResult {
  bytes: Uint8Array;
  fileName: string;
  pageCount: number;
  projectsCount: number;
}

const FOOTER_Y = PDF_MARGIN_BOTTOM - 12;
const MIN_BODY_Y = PDF_MARGIN_BOTTOM + 10;

function getStatusLabel(status: ProjectStatus, locale: PdfLocale): string {
  if (locale === "pt-BR") {
    switch (status) {
      case "active":
        return "Em Andamento";
      case "review":
        return "Em Revisão";
      case "awarded":
        return "Fechado";
      case "archived":
        return "Arquivado";
    }
  }
  switch (status) {
    case "active":
      return "Active";
    case "review":
      return "In Review";
    case "awarded":
      return "Awarded";
    case "archived":
      return "Archived";
  }
}

function getPeriodLabel(
  period: AnalyticsFilterState["period"],
  locale: PdfLocale
): string {
  if (period === "all") {
    return locale === "pt-BR" ? "Todo o período" : "All time";
  }
  if (period === "30d") {
    return locale === "pt-BR" ? "Últimos 30 dias" : "Last 30 days";
  }
  if (period === "90d") {
    return locale === "pt-BR" ? "Últimos 90 dias" : "Last 90 days";
  }
  if (period === "365d") {
    return locale === "pt-BR" ? "Últimos 12 meses" : "Last 12 months";
  }
  return formatMonthKeyLabel(period.slice("month:".length), locale);
}

function getReportLabels(locale: PdfLocale) {
  if (locale === "pt-BR") {
    return {
      brandSubtitle: "Material Control Hub",
      titleAnalytics: "Relatório de Analytics & Desempenho Financeiro",
      titleProject: "Relatório Executivo & Financeiro do Projeto",
      generatedAt: "Gerado em",
      periodLabel: "Período",
      scopeLabel: "Escopo",
      filtersLabel: "Filtros ativos",
      noFiltersApplied: "Nenhum filtro restritivo aplicado (todos os projetos)",
      allProjects: "Todos os projetos",
      allStatuses: "Todos os status",
      projectsWord: "projeto(s)",
      categoriesWord: "categoria(s) ativa(s)",
      revisionLabel: "Revisão",

      methodTitle: "Definições e Base de Interpretação Financeira",
      methodBullets: [
        "Orçamento Total: soma de Material Budget e Equipment/Fuel Budget (planejamento MBT).",
        "Total Cotado Consolidado: soma das cotações escolhidas (manual ou menor completa) com frete nas categorias cotadas. Não representa valor pago.",
        "Comprometido (Projetos Fechados): total cotado restrito a projetos com status Fechado (Awarded); o BuildCore não controla pedidos de compra nem faturas pagas.",
        "Economia Potencial Estimada vs. Realizada: diferença entre a próxima oferta completa elegível e a oferta selecionada (2+ completas). É estimativa potencial, não economia realizada.",
        "Posição vs. Orçamento: comparativo apenas entre projetos cotados. Valores acima do orçamento indicam desvio orçamentário, não perda financeira automática.",
      ],

      sectionKpis: "1. Indicadores Financeiros Consolidados (KPIs)",
      kpiBudget: "Orçamento Total (USD)",
      kpiQuoted: "Total Cotado Consolidado",
      kpiCommitted: "Comprometido (Projetos Fechados)",
      kpiBalance: "Posição vs. Orçamento",
      kpiPotential: "Economia Potencial Estimada",
      kpiRealized: "Economia Realizada",
      kpiCoverage: "Cobertura de Cotações Completas",

      tagQuotedScope: "Escopo: projetos cotados",
      tagAwardedOnly: "Somente status Fechado",
      tagPotential: "POTENCIAL • NÃO REALIZADA",
      tagUnavailable: "INDISPONÍVEL • SEM DADOS DE PAGAMENTO",
      tagEstimatedNote: "Base cotação (sem valor pago)",

      stateAwaitingComplete: "Aguardando cotações completas",
      stateAwaitingTwo: "Aguardando 2+ cotações completas",
      stateNoAwarded: "Nenhum projeto fechado",
      stateNoPayment: "Sem comprovação de pagamento",
      stateNoPaymentDesc:
        "O BuildCore não registra pedidos fechados ou valores pagos para comprovar economia realizada.",
      awardedQuoteRef: "Ref. cotações em projetos fechados (não faturado):",
      noAwardedDesc:
        "Nenhum projeto com status Fechado (Awarded) e cotação neste escopo.",
      underBudgetMargin: "abaixo do orçamento (margem)",
      overBudgetVariance: "acima do orçamento (desvio)",
      comparableCatMeta: "categoria(s) com 2+ completas",
      manualPremiumMeta: "Escolhas manuais acima da menor completa:",
      partialManualMeta: "escolha(s) manual(is) parcial(is) excluída(s)",
      ofActiveCats: "das categorias ativas",
      projectsWithQuotes: "projetos com cotação",
      projectsFullyQuoted: "100% cotados",

      sectionReadiness: "2. Prontidão Operacional — Material Check",
      readinessMeta: (checked: number, total: number, eligible: number, alerts: number) =>
        `${checked}/${total} conferidos (unid. + qtd.) • ${eligible} elegíveis p/ cotação (Final Qty > 0) • ${alerts} alerta(s) pendente(s)`,
      readinessEmpty: "Nenhum material cadastrado neste projeto até o momento.",

      sectionCharts: "Gráficos, Posição Orçamentária & Maturidade",
      chartBudgetTitle: "Orçamento vs. Total Cotado Consolidado por Projeto (USD)",
      chartBudgetLegendBudget: "Orçamento Total",
      chartBudgetLegendUnder: "Cotado (<= orçamento)",
      chartBudgetLegendOver: "Cotado (> orçamento — desvio)",
      chartBudgetCoverageNote:
        "Nota: projetos com cobertura parcial refletem apenas as categorias já cotadas. Valores acima do orçamento representam desvio orçamentário.",
      chartBudgetEmptyTitle: "Sem projetos cotados para exibir o gráfico",
      chartBudgetEmptyDesc:
        "Complete a precificação de ao menos 1 categoria em um projeto para comparar o total cotado frente ao orçamento planejado.",
      chartOverflowNote: (shown: number, total: number) =>
        `Gráfico exibe os ${shown} maiores projetos por orçamento (de ${total} cotados); todos constam na tabela detalhada abaixo.`,

      breakdownTitle: "Posição Orçamentária & Maturidade de Cotações",
      budgetPosHeading: "Projetos vs. Orçamento",
      underRow: "Abaixo do orçamento",
      overRow: "Acima do orçamento (desvio)",
      unquotedRow: "Aguardando cotação completa",
      marginPrefix: "Margem:",
      variancePrefix: "Desvio:",
      unquotedPrefix: "Orçamento sem cotação:",
      maturityHeading: "Maturidade das Categorias Ativas",
      catComparable: "Comparáveis (2+ completas)",
      catSingle: "1 cotação completa (sem comparativo)",
      catPending: "Aguardando cotação completa",
      benchmarksHeading: "Referências Complementares (Estimativas)",
      spreadLabel: "Spread de Mercado (Maior - Menor Completa)",
      splitLabel: "Split Order Teórico (somente materiais, s/ frete)",
      needsTwoShort: "Requer 2+ completas",
      awaitingShort: "Aguardando cotações",

      temporalTitle: "Evolução Temporal das Cotações Completas",
      temporalLegend:
        "Agrupado por mês da data da cotação (quoteDate) — não representa fluxo de caixa ou histórico de revisões de orçamento.",
      temporalInsufficientTitle: "Histórico insuficiente para série temporal",
      temporalInsufficientDesc:
        "O BuildCore armazena apenas o estado atual dos projetos e cotações (sem histórico de revisões ou pagamentos mensais). A série temporal é gerada automaticamente quando há cotações completas registradas em 2 ou mais meses distintos.",
      temporalBasisFound: (months: number, quotes: number, monthNames: string) =>
        `Base no filtro atual: ${months} mês com cotações completas (${monthNames}) • ${quotes} proposta(s) completa(s) datada(s).`,
      temporalBasisNone:
        "Nenhuma cotação completa com data (quoteDate) registrada neste recorte.",
      temporalBarLegend: "Cotações completas por categoria (mês de quoteDate)",

      sectionProjectTable: "Desempenho Financeiro por Projeto",
      colProject: "Projeto / Status",
      colCoverage: "Cobertura",
      colBudget: "Orçamento Total",
      colQuoted: "Cotado (Mat + Frete)",
      colVariance: "Desvio vs. Orçamento",
      colPotential: "Economia Potencial",
      badgeFull: "100%",
      badgePartial: "Parcial",
      badgeUnquoted: "Sem cotação",
      badgeUnder: "Abaixo",
      badgeOver: "Acima (desvio)",
      pendingQuote: "Sem cotação",

      sectionCategoryTable: "Oferta Selecionada vs. Próxima Oferta Elegível (por Categoria)",
      colProjectCat: "Projeto / Categoria",
      colComplete: "Completas",
      colSelected: "Oferta Selecionada",
      colNextOffer: "Próxima Oferta Elegível",
      colDelta: "Diferença vs. Próxima",
      colSpread: "Spread (Max - Min)",
      awaitingSecond: "Aguardando 2ª completa",
      partialManualCell: "Manual parcial",
      badgeManual: "Manual",
      badgeAuto: "Auto",
      emptyProjectsNotice:
        "Nenhum projeto corresponde aos filtros selecionados neste relatório.",
      emptyCategoriesNotice:
        "Nenhuma categoria ativa cadastrada nos projetos deste escopo.",

      footerText:
        "BuildCore • Relatório compartilhável de desempenho financeiro (valores em USD; economia potencial não representa economia realizada)",
      pageOf: (p: number, total: number) => `Página ${p} de ${total}`,
    };
  }

  return {
    brandSubtitle: "Material Control Hub",
    titleAnalytics: "Analytics & Financial Performance Report",
    titleProject: "Project Executive & Financial Report",
    generatedAt: "Generated",
    periodLabel: "Period",
    scopeLabel: "Scope",
    filtersLabel: "Active filters",
    noFiltersApplied: "No restrictive filters applied (all projects)",
    allProjects: "All projects",
    allStatuses: "All statuses",
    projectsWord: "project(s)",
    categoriesWord: "active category(ies)",
    revisionLabel: "Revision",

    methodTitle: "Financial Definitions & Interpretation Basis",
    methodBullets: [
      "Total Budget: sum of Material Budget and Equipment/Fuel Budget (MBT baseline).",
      "Consolidated Quoted Total: sum of selected quotes (manual or lowest Complete) including freight across quoted categories. Not actual paid spend.",
      "Committed (Awarded Projects): quoted total restricted to Awarded projects; BuildCore does not track purchase orders or paid invoices.",
      "Estimated Potential vs. Realized Savings: gap between next eligible complete offer and selected complete offer (2+ complete quotes). Estimated potential, not realized savings.",
      "Position vs. Budget: compared strictly across quoted projects. Over-budget values indicate budget variance, not automatic financial loss.",
    ],

    sectionKpis: "1. Consolidated Financial Indicators (KPIs)",
    kpiBudget: "Total Budget (USD)",
    kpiQuoted: "Consolidated Quoted Total",
    kpiCommitted: "Committed (Awarded Projects)",
    kpiBalance: "Position vs. Budget",
    kpiPotential: "Estimated Potential Savings",
    kpiRealized: "Realized Savings",
    kpiCoverage: "Complete Quote Coverage",

    tagQuotedScope: "Scope: quoted projects only",
    tagAwardedOnly: "Awarded status only",
    tagPotential: "POTENTIAL • NOT REALIZED",
    tagUnavailable: "UNAVAILABLE • NO PAYMENT DATA",
    tagEstimatedNote: "Quote-based (no payment log)",

    stateAwaitingComplete: "Awaiting complete quotes",
    stateAwaitingTwo: "Awaiting 2+ complete quotes",
    stateNoAwarded: "No awarded projects",
    stateNoPayment: "No payment verification",
    stateNoPaymentDesc:
      "BuildCore does not track closed purchase orders or actual paid amounts to verify realized savings.",
    awardedQuoteRef: "Quote-based delta on awarded projects (uninvoiced):",
    noAwardedDesc:
      "No projects with Awarded status and quotes in this scope.",
    underBudgetMargin: "under budget (margin)",
    overBudgetVariance: "over budget (variance)",
    comparableCatMeta: "comparable category(ies) with 2+ complete",
    manualPremiumMeta: "Manual selections above lowest complete:",
    partialManualMeta: "partial manual selection(s) excluded",
    ofActiveCats: "of active categories",
    projectsWithQuotes: "projects with quotes",
    projectsFullyQuoted: "100% quoted",

    sectionReadiness: "2. Operational Readiness — Material Check",
    readinessMeta: (checked: number, total: number, eligible: number, alerts: number) =>
      `${checked}/${total} checked (unit + qty) • ${eligible} eligible for quoting (Final Qty > 0) • ${alerts} pending alert(s)`,
    readinessEmpty: "No material items registered in this project yet.",

    sectionCharts: "Charts, Budget Position & Quote Maturity",
    chartBudgetTitle: "Budget vs. Consolidated Quoted by Project (USD)",
    chartBudgetLegendBudget: "Total Budget",
    chartBudgetLegendUnder: "Quoted (<= budget)",
    chartBudgetLegendOver: "Quoted (> budget — variance)",
    chartBudgetCoverageNote:
      "Note: projects with partial coverage reflect only quoted categories so far. Over-budget values represent variance, not loss.",
    chartBudgetEmptyTitle: "No quoted projects available to chart",
    chartBudgetEmptyDesc:
      "Complete pricing for at least 1 category in a project to compare quoted totals against planned budget.",
    chartOverflowNote: (shown: number, total: number) =>
      `Chart shows top ${shown} quoted projects by budget (of ${total}); all projects appear in the table below.`,

    breakdownTitle: "Budget Position & Quote Maturity",
    budgetPosHeading: "Projects vs. Budget",
    underRow: "Under budget",
    overRow: "Over budget (variance)",
    unquotedRow: "Awaiting complete quotes",
    marginPrefix: "Margin:",
    variancePrefix: "Variance:",
    unquotedPrefix: "Unquoted budget:",
    maturityHeading: "Active Category Maturity",
    catComparable: "Comparable (2+ complete)",
    catSingle: "1 complete quote (not comparable)",
    catPending: "Awaiting complete quote",
    benchmarksHeading: "Additional Quote Benchmarks (Estimated)",
    spreadLabel: "Market Spread (Highest - Lowest Complete)",
    splitLabel: "Theoretical Split Order (materials only, excl. freight)",
    needsTwoShort: "Requires 2+ complete",
    awaitingShort: "Awaiting quotes",

    temporalTitle: "Complete Quotes Temporal Evolution",
    temporalLegend:
      "Grouped by vendor quoteDate month — does not represent cashflow or budget revision history.",
    temporalInsufficientTitle: "Insufficient history for time-series chart",
    temporalInsufficientDesc:
      "BuildCore stores only the current state of projects and quotes (no revision history or monthly payment logs). Monthly evolution unlocks automatically once complete quotes span 2 or more distinct months.",
    temporalBasisFound: (months: number, quotes: number, monthNames: string) =>
      `Current filter basis: ${months} month with complete quotes (${monthNames}) • ${quotes} dated complete quote(s).`,
    temporalBasisNone:
      "No complete quotes with a recorded quoteDate in this scope.",
    temporalBarLegend: "Complete category quotes (by quoteDate month)",

    sectionProjectTable: "Financial Performance by Project",
    colProject: "Project / Status",
    colCoverage: "Coverage",
    colBudget: "Total Budget",
    colQuoted: "Quoted (Mat + Freight)",
    colVariance: "Variance vs. Budget",
    colPotential: "Potential Savings",
    badgeFull: "100%",
    badgePartial: "Partial",
    badgeUnquoted: "Unquoted",
    badgeUnder: "Under",
    badgeOver: "Over (variance)",
    pendingQuote: "Pending quote",

    sectionCategoryTable: "Selected Offer vs. Next Eligible Offer (by Category)",
    colProjectCat: "Project / Category",
    colComplete: "Complete",
    colSelected: "Selected Offer",
    colNextOffer: "Next Eligible Offer",
    colDelta: "Delta vs. Next",
    colSpread: "Spread (Max - Min)",
    awaitingSecond: "Awaiting 2nd complete",
    partialManualCell: "Partial manual",
    badgeManual: "Manual",
    badgeAuto: "Auto",
    emptyProjectsNotice:
      "No projects match the selected filters for this report.",
    emptyCategoriesNotice:
      "No active categories found across projects in this scope.",

    footerText:
      "BuildCore • Shareable Financial Performance Report (values in USD; potential savings are not realized savings)",
    pageOf: (p: number, total: number) => `Page ${p} of ${total}`,
  };
}

interface ReportKpiCard {
  label: string;
  tag?: string;
  tagColor?: PdfRgb;
  value: string;
  valueColor: PdfRgb;
  meta: string;
  tintBg?: PdfRgb;
}

function drawReportKpiRow(
  ops: string[],
  topY: number,
  cards: ReportKpiCard[]
): number {
  const gap = 8;
  const cardW = (PDF_CONTENT_WIDTH - gap * (cards.length - 1)) / cards.length;
  const padX = 7;
  const padY = 6;

  const prepared = cards.map((c) => ({
    card: c,
    labelLines: wrapPdfText(c.label, cardW - padX * 2, 7.2, true),
    tagLines: c.tag ? wrapPdfText(c.tag, cardW - padX * 2, 6.4, true) : [],
    valueLines: wrapPdfText(c.value, cardW - padX * 2, 10.5, true),
    metaLines: wrapPdfText(c.meta, cardW - padX * 2, 7.1, false),
  }));

  const maxH = Math.max(
    ...prepared.map(
      (p) =>
        padY * 2 +
        p.labelLines.length * 9 +
        (p.tagLines.length > 0 ? p.tagLines.length * 8 + 2 : 0) +
        p.valueLines.length * 12.5 +
        p.metaLines.length * 9 +
        5
    ),
    62
  );

  const bottomY = topY - maxH;

  prepared.forEach((p, idx) => {
    const x = PDF_MARGIN_X + idx * (cardW + gap);
    ops.push(
      drawPdfRect(
        x,
        bottomY,
        cardW,
        maxH,
        p.card.tintBg ?? PDF_COLORS.white,
        PDF_COLORS.border,
        0.55
      )
    );

    let y = topY - padY - 7;
    for (const line of p.labelLines) {
      ops.push(drawPdfText(line, x + padX, y, 7.2, "F2", PDF_COLORS.muted));
      y -= 9;
    }
    if (p.tagLines.length > 0) {
      y -= 1;
      for (const line of p.tagLines) {
        ops.push(
          drawPdfText(
            line,
            x + padX,
            y,
            6.4,
            "F2",
            p.card.tagColor ?? PDF_COLORS.cobalt
          )
        );
        y -= 8;
      }
    }
    y -= 2;
    for (const line of p.valueLines) {
      ops.push(drawPdfText(line, x + padX, y, 10.5, "F2", p.card.valueColor));
      y -= 12.5;
    }
    y -= 1;
    for (const line of p.metaLines) {
      ops.push(
        drawPdfText(line, x + padX, y, 7.1, "F1", PDF_COLORS.textSecondary)
      );
      y -= 9;
    }
  });

  return bottomY;
}

/**
 * Draws a crisp vector grouped bar chart (Budget vs. Quoted) directly in PDF coordinates.
 */
function drawBudgetVsQuotedVectorChart(
  ops: string[],
  x: number,
  topY: number,
  width: number,
  height: number,
  projects: ProjectWithAnalytics[],
  labels: ReturnType<typeof getReportLabels>
) {
  const bottomY = topY - height;
  ops.push(
    drawPdfRect(
      x,
      bottomY,
      width,
      height,
      PDF_COLORS.white,
      PDF_COLORS.border,
      0.55
    )
  );

  let y = topY - 14;
  ops.push(
    drawPdfText(
      labels.chartBudgetTitle,
      x + 10,
      y,
      8.8,
      "F2",
      PDF_COLORS.text
    )
  );
  y -= 11;

  // Legend row
  const legendItems: { color: PdfRgb; label: string }[] = [
    { color: [0.58, 0.64, 0.72], label: labels.chartBudgetLegendBudget },
    { color: PDF_COLORS.cobalt, label: labels.chartBudgetLegendUnder },
    { color: [0.96, 0.62, 0.04], label: labels.chartBudgetLegendOver },
  ];
  let lx = x + 10;
  for (const item of legendItems) {
    ops.push(drawPdfRect(lx, y - 1, 7, 7, item.color));
    lx += 10;
    ops.push(
      drawPdfText(item.label, lx, y, 7.1, "F1", PDF_COLORS.textSecondary)
    );
    lx += measurePdfTextWidth(item.label, 7.1, false) + 14;
  }

  const quotedProjects = projects.filter(
    (p) => p.analytics.consolidatedProjectTotal !== null
  );

  if (quotedProjects.length === 0) {
    const emptyTop = y - 14;
    const emptyH = Math.max(70, emptyTop - bottomY - 22);
    const emptyBot = emptyTop - emptyH;
    ops.push(
      drawPdfRect(
        x + 12,
        emptyBot,
        width - 24,
        emptyH,
        PDF_COLORS.altBg,
        PDF_COLORS.border,
        0.5
      )
    );
    const tLines = wrapPdfText(
      labels.chartBudgetEmptyTitle,
      width - 48,
      8.8,
      true
    );
    const dLines = wrapPdfText(
      labels.chartBudgetEmptyDesc,
      width - 48,
      7.8,
      false
    );
    let cy = emptyBot + emptyH / 2 + (tLines.length + dLines.length) * 4;
    for (const l of tLines) {
      const lw = measurePdfTextWidth(l, 8.8, true);
      ops.push(
        drawPdfText(l, x + (width - lw) / 2, cy, 8.8, "F2", PDF_COLORS.text)
      );
      cy -= 11;
    }
    cy -= 2;
    for (const l of dLines) {
      const lw = measurePdfTextWidth(l, 7.8, false);
      ops.push(
        drawPdfText(l, x + (width - lw) / 2, cy, 7.8, "F1", PDF_COLORS.muted)
      );
      cy -= 10;
    }
    return;
  }

  // Cap plotted projects to top 8 by budget so bars & labels stay wide and crisp
  const MAX_BARS = 8;
  const chartEntries =
    quotedProjects.length > MAX_BARS
      ? [...quotedProjects]
          .sort((a, b) => b.analytics.totalBudget - a.analytics.totalBudget)
          .slice(0, MAX_BARS)
      : quotedProjects;

  const plotLeft = x + 54;
  const plotRight = x + width - 14;
  const plotTop = y - 14;
  const noteReserved = quotedProjects.length > MAX_BARS ? 36 : 26;
  const plotBottom = bottomY + 34 + noteReserved;
  const plotW = plotRight - plotLeft;
  const plotH = Math.max(70, plotTop - plotBottom);

  const rawMax = Math.max(
    1,
    ...chartEntries.flatMap((e) => [
      e.analytics.totalBudget,
      e.analytics.consolidatedProjectTotal ?? 0,
    ])
  );
  // Nice rounded Y-axis ceiling
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawMax)));
  const niceMax = Math.ceil((rawMax * 1.12) / (magnitude / 2)) * (magnitude / 2);

  // Draw 4 horizontal gridlines & Y ticks
  const ticks = 4;
  for (let i = 0; i <= ticks; i++) {
    const ratio = i / ticks;
    const gy = plotBottom + ratio * plotH;
    const val = niceMax * ratio;
    ops.push(
      drawPdfLine(
        plotLeft,
        gy,
        plotRight,
        gy,
        i === 0 ? PDF_COLORS.border : PDF_COLORS.borderLight,
        i === 0 ? 0.6 : 0.4
      )
    );
    const tickLabel = i === 0 ? "$0" : formatCurrencyCompact(val);
    const tw = measurePdfTextWidth(tickLabel, 6.8, false);
    ops.push(
      drawPdfText(
        tickLabel,
        plotLeft - 5 - tw,
        gy - 2.3,
        6.8,
        "F1",
        PDF_COLORS.muted
      )
    );
  }

  // Draw grouped bars
  const groupSlotW = plotW / chartEntries.length;
  const barGap = 4;
  const barW = Math.min(30, Math.max(12, (groupSlotW * 0.68 - barGap) / 2));

  chartEntries.forEach((entry, idx) => {
    const center = plotLeft + groupSlotW * (idx + 0.5);
    const bX = center - barW - barGap / 2;
    const qX = center + barGap / 2;

    const budgetVal = entry.analytics.totalBudget;
    const quotedVal = entry.analytics.consolidatedProjectTotal ?? 0;
    const isOver = entry.budgetPosition === "over";

    const bH = Math.max(1, (budgetVal / niceMax) * plotH);
    const qH = Math.max(1, (quotedVal / niceMax) * plotH);

    // Budget bar
    ops.push(drawPdfRect(bX, plotBottom, barW, bH, [0.58, 0.64, 0.72]));
    const bValTxt = formatCurrencyCompact(budgetVal);
    const bValW = measurePdfTextWidth(bValTxt, 6.3, false);
    ops.push(
      drawPdfText(
        bValTxt,
        bX + (barW - bValW) / 2,
        plotBottom + bH + 3,
        6.3,
        "F1",
        PDF_COLORS.muted
      )
    );

    // Quoted bar
    const qColor: PdfRgb = isOver ? [0.96, 0.62, 0.04] : PDF_COLORS.cobalt;
    ops.push(drawPdfRect(qX, plotBottom, barW, qH, qColor));
    const qValTxt = formatCurrencyCompact(quotedVal);
    const qValW = measurePdfTextWidth(qValTxt, 6.3, true);
    ops.push(
      drawPdfText(
        qValTxt,
        qX + (barW - qValW) / 2,
        plotBottom + qH + 3,
        6.3,
        "F2",
        isOver ? PDF_COLORS.amberDark : PDF_COLORS.cobalt
      )
    );

    // X-axis wrapped label + coverage tag
    const labelLines = wrapPdfText(
      entry.project.name,
      Math.max(48, groupSlotW - 8),
      6.7,
      true
    ).slice(0, 2);
    let ly = plotBottom - 10;
    for (const line of labelLines) {
      const lw = measurePdfTextWidth(line, 6.7, true);
      ops.push(
        drawPdfText(line, center - lw / 2, ly, 6.7, "F2", PDF_COLORS.text)
      );
      ly -= 8.5;
    }
    const covTxt = `${entry.completeCategoriesCount}/${entry.analytics.activeCategoriesCount} cat.`;
    const covW = measurePdfTextWidth(covTxt, 6.2, false);
    ops.push(
      drawPdfText(covTxt, center - covW / 2, ly, 6.2, "F1", PDF_COLORS.muted)
    );
  });

  // Coverage footnote
  let noteY = bottomY + noteReserved - 8;
  if (quotedProjects.length > MAX_BARS) {
    ops.push(
      drawPdfText(
        labels.chartOverflowNote(MAX_BARS, quotedProjects.length),
        x + 10,
        noteY,
        6.8,
        "F2",
        PDF_COLORS.cobalt
      )
    );
    noteY -= 9.5;
  }
  const noteLines = wrapPdfText(
    labels.chartBudgetCoverageNote,
    width - 20,
    6.7,
    false
  );
  for (const nl of noteLines) {
    ops.push(drawPdfText(nl, x + 10, noteY, 6.7, "F1", PDF_COLORS.muted));
    noteY -= 8.5;
  }
}

/**
 * Draws the Budget Position, Category Quote Maturity, and Market Benchmarks panel.
 */
function drawPortfolioBreakdownPanel(
  ops: string[],
  x: number,
  topY: number,
  width: number,
  height: number,
  summary: FinancialPerformanceSummary,
  labels: ReturnType<typeof getReportLabels>
) {
  const bottomY = topY - height;
  ops.push(
    drawPdfRect(
      x,
      bottomY,
      width,
      height,
      PDF_COLORS.white,
      PDF_COLORS.border,
      0.55
    )
  );

  const padX = 10;
  const innerW = width - padX * 2;
  let y = topY - 14;

  ops.push(
    drawPdfText(labels.breakdownTitle, x + padX, y, 8.8, "F2", PDF_COLORS.text)
  );
  y -= 14;

  // 1. Projects vs Budget proportional bars
  ops.push(
    drawPdfText(
      labels.budgetPosHeading.toUpperCase(),
      x + padX,
      y,
      6.8,
      "F2",
      PDF_COLORS.muted
    )
  );
  y -= 11;

  const budgetRows: {
    label: string;
    count: number;
    detail: string;
    color: PdfRgb;
  }[] = [
    {
      label: labels.underRow,
      count: summary.underBudgetProjectsCount,
      detail:
        summary.underBudgetProjectsCount > 0
          ? `${labels.marginPrefix} +${formatCurrency(summary.underBudgetTotalMargin)}`
          : "",
      color: PDF_COLORS.emerald,
    },
    {
      label: labels.overRow,
      count: summary.overBudgetProjectsCount,
      detail:
        summary.overBudgetProjectsCount > 0
          ? `${labels.variancePrefix} +${formatCurrency(summary.overBudgetTotalVariance)}`
          : "",
      color: [0.96, 0.62, 0.04],
    },
    {
      label: labels.unquotedRow,
      count: summary.unquotedProjectsCount,
      detail:
        summary.unquotedProjectsCount > 0
          ? `${labels.unquotedPrefix} ${formatCurrency(summary.budgetOfUnquotedProjects)}`
          : "",
      color: [0.58, 0.64, 0.72],
    },
  ];

  for (const row of budgetRows) {
    const pct =
      summary.totalProjectsCount > 0
        ? Math.round((row.count / summary.totalProjectsCount) * 100)
        : 0;
    ops.push(
      drawPdfText(row.label, x + padX, y, 7.3, "F2", PDF_COLORS.textSecondary)
    );
    const rightStr = row.detail
      ? `${row.detail}  •  ${row.count} (${pct}%)`
      : `${row.count} (${pct}%)`;
    const rw = measurePdfTextWidth(rightStr, 7.1, true);
    ops.push(
      drawPdfText(
        rightStr,
        x + width - padX - rw,
        y,
        7.1,
        "F2",
        PDF_COLORS.text
      )
    );
    y -= 6;
    ops.push(drawPdfRect(x + padX, y - 4, innerW, 4.5, PDF_COLORS.headerBg));
    if (pct > 0) {
      ops.push(
        drawPdfRect(x + padX, y - 4, (innerW * pct) / 100, 4.5, row.color)
      );
    }
    y -= 13;
  }

  // Divider
  ops.push(
    drawPdfLine(x + padX, y + 4, x + width - padX, y + 4, PDF_COLORS.borderLight, 0.5)
  );
  y -= 8;

  // 2. Category Quote Maturity
  ops.push(
    drawPdfText(
      `${labels.maturityHeading.toUpperCase()} (${summary.totalActiveCategoriesCount})`,
      x + padX,
      y,
      6.8,
      "F2",
      PDF_COLORS.muted
    )
  );
  y -= 11;

  const singleComplete = Math.max(
    0,
    summary.categoriesWithCompleteQuoteCount -
      summary.categoriesWithTwoPlusCompleteCount
  );
  const catRows: { label: string; count: number; color: PdfRgb }[] = [
    {
      label: labels.catComparable,
      count: summary.categoriesWithTwoPlusCompleteCount,
      color: PDF_COLORS.emerald,
    },
    {
      label: labels.catSingle,
      count: singleComplete,
      color: PDF_COLORS.cobalt,
    },
    {
      label: labels.catPending,
      count: summary.categoriesAwaitingCompleteCount,
      color: [0.58, 0.64, 0.72],
    },
  ];

  for (const cr of catRows) {
    const pct =
      summary.totalActiveCategoriesCount > 0
        ? Math.round((cr.count / summary.totalActiveCategoriesCount) * 100)
        : 0;
    ops.push(drawPdfRect(x + padX, y, 5.5, 5.5, cr.color));
    ops.push(
      drawPdfText(cr.label, x + padX + 9, y, 7.3, "F1", PDF_COLORS.textSecondary)
    );
    const valStr = `${cr.count} (${pct}%)`;
    const vw = measurePdfTextWidth(valStr, 7.3, true);
    ops.push(
      drawPdfText(valStr, x + width - padX - vw, y, 7.3, "F2", PDF_COLORS.text)
    );
    y -= 12.5;
  }

  // Divider
  ops.push(
    drawPdfLine(x + padX, y + 4, x + width - padX, y + 4, PDF_COLORS.borderLight, 0.5)
  );
  y -= 8;

  // 3. Complementary Benchmarks (Spread + Theoretical Split Order)
  ops.push(
    drawPdfText(
      labels.benchmarksHeading.toUpperCase(),
      x + padX,
      y,
      6.8,
      "F2",
      PDF_COLORS.muted
    )
  );
  y -= 11;

  const benchBoxes: { label: string; value: string; color: PdfRgb }[] = [
    {
      label: labels.spreadLabel,
      value:
        summary.totalMarketSpread !== null
          ? formatCurrency(summary.totalMarketSpread)
          : labels.needsTwoShort,
      color:
        summary.totalMarketSpread !== null ? PDF_COLORS.text : PDF_COLORS.muted,
    },
    {
      label: labels.splitLabel,
      value:
        summary.theoreticalSplitSavings !== null
          ? `${summary.theoreticalSplitSavings > 0 ? "+" : ""}${formatCurrency(summary.theoreticalSplitSavings)}`
          : labels.awaitingShort,
      color:
        summary.theoreticalSplitSavings !== null
          ? PDF_COLORS.cyan
          : PDF_COLORS.muted,
    },
  ];

  const boxH = 30;
  for (const bb of benchBoxes) {
    ops.push(
      drawPdfRect(
        x + padX,
        y - boxH + 6,
        innerW,
        boxH,
        PDF_COLORS.altBg,
        PDF_COLORS.borderLight,
        0.45
      )
    );
    ops.push(
      drawPdfText(bb.label, x + padX + 6, y - 4, 6.8, "F1", PDF_COLORS.muted)
    );
    ops.push(
      drawPdfText(bb.value, x + padX + 6, y - 16, 8.8, "F2", bb.color)
    );
    y -= boxH + 5;
  }
}

/**
 * Draws the Temporal Evolution section: vector monthly bar chart when >= 2 months exist,
 * OR a transparent explanatory card when history is insufficient.
 */
function drawTemporalEvolutionBlock(
  ops: string[],
  topY: number,
  height: number,
  summary: FinancialPerformanceSummary,
  locale: PdfLocale,
  labels: ReturnType<typeof getReportLabels>
) {
  const x = PDF_MARGIN_X;
  const width = PDF_CONTENT_WIDTH;
  const bottomY = topY - height;

  ops.push(
    drawPdfRect(
      x,
      bottomY,
      width,
      height,
      PDF_COLORS.white,
      PDF_COLORS.border,
      0.55
    )
  );

  let y = topY - 14;
  ops.push(
    drawPdfText(labels.temporalTitle, x + 10, y, 8.8, "F2", PDF_COLORS.text)
  );
  y -= 10;
  ops.push(
    drawPdfText(labels.temporalLegend, x + 10, y, 7.1, "F1", PDF_COLORS.muted)
  );

  const evo = summary.temporalEvolution;

  if (!evo.hasSufficientHistory) {
    const boxTop = y - 10;
    const boxH = Math.max(54, boxTop - bottomY - 10);
    const boxBot = boxTop - boxH;
    ops.push(
      drawPdfRect(
        x + 10,
        boxBot,
        width - 20,
        boxH,
        PDF_COLORS.altBg,
        PDF_COLORS.border,
        0.5
      )
    );

    let ty = boxTop - 13;
    ops.push(
      drawPdfText(
        labels.temporalInsufficientTitle,
        x + 18,
        ty,
        8.2,
        "F2",
        PDF_COLORS.text
      )
    );
    ty -= 11;
    const descLines = wrapPdfText(
      labels.temporalInsufficientDesc,
      width - 36,
      7.4,
      false
    );
    for (const dl of descLines) {
      ops.push(
        drawPdfText(dl, x + 18, ty, 7.4, "F1", PDF_COLORS.textSecondary)
      );
      ty -= 9.5;
    }
    ty -= 2;
    const basisTxt =
      evo.distinctMonthsCount > 0
        ? labels.temporalBasisFound(
            evo.distinctMonthsCount,
            evo.completeQuotesWithDateCount,
            evo.points
              .map((p) => formatMonthKeyLabel(p.monthKey, locale))
              .join(", ")
          )
        : labels.temporalBasisNone;
    ops.push(
      drawPdfText(basisTxt, x + 18, ty, 7.2, "F2", PDF_COLORS.cobalt)
    );
    return;
  }

  // Vector bar chart for 2+ distinct months
  const plotLeft = x + 42;
  const plotRight = x + width - 16;
  const plotTop = y - 16;
  const plotBottom = bottomY + 26;
  const plotW = plotRight - plotLeft;
  const plotH = Math.max(46, plotTop - plotBottom);

  const maxQuotes = Math.max(
    1,
    ...evo.points.map((p) => p.completeQuotesCount)
  );
  const niceMax = Math.ceil(maxQuotes * 1.15);

  // Legend on top-right
  const legW = measurePdfTextWidth(labels.temporalBarLegend, 7, false);
  ops.push(
    drawPdfRect(plotRight - legW - 12, topY - 14, 7, 7, PDF_COLORS.cobalt)
  );
  ops.push(
    drawPdfText(
      labels.temporalBarLegend,
      plotRight - legW,
      topY - 13,
      7,
      "F1",
      PDF_COLORS.textSecondary
    )
  );

  // Gridlines (0, mid, max)
  for (let i = 0; i <= 2; i++) {
    const ratio = i / 2;
    const gy = plotBottom + ratio * plotH;
    const val = Math.round(niceMax * ratio);
    ops.push(
      drawPdfLine(
        plotLeft,
        gy,
        plotRight,
        gy,
        i === 0 ? PDF_COLORS.border : PDF_COLORS.borderLight,
        i === 0 ? 0.6 : 0.4
      )
    );
    const lbl = String(val);
    const tw = measurePdfTextWidth(lbl, 6.8, false);
    ops.push(
      drawPdfText(lbl, plotLeft - 5 - tw, gy - 2, 6.8, "F1", PDF_COLORS.muted)
    );
  }

  const slotW = plotW / evo.points.length;
  const barW = Math.min(36, Math.max(14, slotW * 0.45));

  evo.points.forEach((pt, idx) => {
    const center = plotLeft + slotW * (idx + 0.5);
    const bh = Math.max(2, (pt.completeQuotesCount / niceMax) * plotH);
    ops.push(
      drawPdfRect(center - barW / 2, plotBottom, barW, bh, PDF_COLORS.cobalt)
    );

    const valTxt = `${pt.completeQuotesCount} (${formatCurrencyCompact(pt.quotedTotalSum)})`;
    const vw = measurePdfTextWidth(valTxt, 6.5, true);
    ops.push(
      drawPdfText(
        valTxt,
        center - vw / 2,
        plotBottom + bh + 3,
        6.5,
        "F2",
        PDF_COLORS.text
      )
    );

    const mLabel = formatMonthKeyLabel(pt.monthKey, locale);
    const mlw = measurePdfTextWidth(mLabel, 7, true);
    ops.push(
      drawPdfText(
        mLabel,
        center - mlw / 2,
        plotBottom - 11,
        7,
        "F2",
        PDF_COLORS.textSecondary
      )
    );
  });
}

/**
 * Draws the Operational Material Check Readiness bar & 6 status counts (used for Individual Project Reports).
 */
function drawOperationalReadinessBlock(
  ops: string[],
  topY: number,
  entry: ProjectWithAnalytics,
  labels: ReturnType<typeof getReportLabels>
): number {
  const analytics = entry.analytics;
  const checkedValid =
    analytics.statusCounts["Match"] +
    analytics.statusCounts["Under"] +
    analytics.statusCounts["Over"];

  const boxH = analytics.totalItems === 0 ? 48 : 82;
  const bottomY = topY - boxH;

  ops.push(
    drawPdfRect(
      PDF_MARGIN_X,
      bottomY,
      PDF_CONTENT_WIDTH,
      boxH,
      PDF_COLORS.white,
      PDF_COLORS.border,
      0.55
    )
  );

  let y = topY - 13;
  ops.push(
    drawPdfText(
      labels.sectionReadiness,
      PDF_MARGIN_X + 10,
      y,
      8.6,
      "F2",
      PDF_COLORS.text
    )
  );

  if (analytics.totalItems === 0) {
    ops.push(
      drawPdfText(
        labels.readinessEmpty,
        PDF_MARGIN_X + 10,
        y - 16,
        7.8,
        "F1",
        PDF_COLORS.muted
      )
    );
    return bottomY;
  }

  const metaStr = labels.readinessMeta(
    checkedValid,
    analytics.totalItems,
    analytics.eligibleForQuoteCount,
    analytics.alertsCount
  );
  const mw = measurePdfTextWidth(metaStr, 7.2, false);
  ops.push(
    drawPdfText(
      metaStr,
      PDF_MARGIN_X + PDF_CONTENT_WIDTH - 10 - mw,
      y,
      7.2,
      "F1",
      PDF_COLORS.textSecondary
    )
  );

  // Stacked horizontal progress bar
  const barX = PDF_MARGIN_X + 10;
  const barW = PDF_CONTENT_WIDTH - 20;
  const barY = y - 16;
  const barH = 8;
  ops.push(drawPdfRect(barX, barY, barW, barH, PDF_COLORS.headerBg));

  const segColors: Record<string, PdfRgb> = {
    Match: [0.06, 0.72, 0.51],
    Under: [0.02, 0.71, 0.83],
    Over: [0.95, 0.25, 0.37],
    "Unit review": [0.96, 0.62, 0.04],
    "No final qty": [0.58, 0.64, 0.72],
    "No MBT qty": [0.39, 0.45, 0.55],
  };

  let sx = barX;
  for (const seg of analytics.dashboardStatusDistribution) {
    if (seg.count <= 0) continue;
    const sw = (seg.count / analytics.totalItems) * barW;
    ops.push(
      drawPdfRect(
        sx,
        barY,
        sw,
        barH,
        segColors[seg.key] ?? PDF_COLORS.muted
      )
    );
    sx += sw;
  }

  // 6 status tiles
  const tileGap = 6;
  const tiles = analytics.dashboardStatusDistribution;
  const tileW = (barW - tileGap * (tiles.length - 1)) / tiles.length;
  const tileY = barY - 26;

  tiles.forEach((item, idx) => {
    const tx = barX + idx * (tileW + tileGap);
    const pct =
      analytics.totalItems > 0
        ? Math.round((item.count / analytics.totalItems) * 100)
        : 0;
    ops.push(
      drawPdfRect(
        tx,
        tileY,
        tileW,
        20,
        PDF_COLORS.altBg,
        PDF_COLORS.borderLight,
        0.4
      )
    );
    ops.push(
      drawPdfRect(
        tx + 5,
        tileY + 7.5,
        5,
        5,
        segColors[item.key] ?? PDF_COLORS.muted
      )
    );
    ops.push(
      drawPdfText(
        item.label,
        tx + 13,
        tileY + 7.5,
        6.9,
        "F1",
        PDF_COLORS.textSecondary
      )
    );
    const valStr = `${item.count} (${pct}%)`;
    const vw = measurePdfTextWidth(valStr, 7, true);
    ops.push(
      drawPdfText(valStr, tx + tileW - 5 - vw, tileY + 7.5, 7, "F2", PDF_COLORS.text)
    );
  });

  return bottomY;
}

function buildReportFileName(
  mode: AnalyticsReportMode,
  selectedProjectName: string | null | undefined,
  generatedAt: Date
): string {
  const y = generatedAt.getFullYear();
  const m = String(generatedAt.getMonth() + 1).padStart(2, "0");
  const d = String(generatedAt.getDate()).padStart(2, "0");
  if (mode === "project" && selectedProjectName) {
    return `BuildCore_ProjectReport_${slugifyPdfFilenamePart(selectedProjectName, 34)}_${y}${m}${d}.pdf`;
  }
  if (selectedProjectName) {
    return `BuildCore_FinancialAnalytics_${slugifyPdfFilenamePart(selectedProjectName, 30)}_${y}${m}${d}.pdf`;
  }
  return `BuildCore_FinancialAnalytics_Portfolio_${y}${m}${d}.pdf`;
}

/**
 * Generates a multi-page, shareable, print-styled PDF report (PDF 1.4) of
 * BuildCore's Financial Performance / Analytics view or an Individual Project Dashboard.
 */
export function buildAnalyticsPdfReport(
  options: AnalyticsPdfReportOptions
): AnalyticsPdfReportResult {
  const {
    mode,
    summary,
    filters,
    selectedProjectName,
    totalPortfolioProjectsCount,
    locale,
    generatedAt = new Date(),
  } = options;

  const labels = getReportLabels(locale);
  const generatedStr = formatPdfTimestamp(generatedAt, locale);
  const periodText = getPeriodLabel(filters.period, locale);

  const singleProject =
    summary.projects.length === 1 &&
    (mode === "project" || filters.projectId !== "all")
      ? summary.projects[0]
      : null;

  const reportTitle =
    mode === "project" && singleProject
      ? `${labels.titleProject} — ${singleProject.project.name}`
      : labels.titleAnalytics;

  const activeFiltersList: string[] = [];
  if (filters.period !== "all") {
    activeFiltersList.push(`${labels.periodLabel}: ${periodText}`);
  }
  if (filters.projectId !== "all" && (selectedProjectName || singleProject)) {
    activeFiltersList.push(
      `Projeto: ${selectedProjectName ?? singleProject?.project.name}`
    );
  }
  if (filters.status !== "all") {
    activeFiltersList.push(
      `Status: ${getStatusLabel(filters.status, locale)}`
    );
  }

  const scopeSummaryStr = singleProject
    ? `${singleProject.project.name} (${labels.revisionLabel}: ${singleProject.project.revision} • ${getStatusLabel(singleProject.project.status, locale)}) • ${summary.totalActiveCategoriesCount} ${labels.categoriesWord}`
    : `${summary.totalProjectsCount} / ${totalPortfolioProjectsCount} ${labels.projectsWord} • ${summary.totalActiveCategoriesCount} ${labels.categoriesWord}`;

  const pageStreams: string[][] = [];
  let currentOps: string[] = [];
  let cursorY = PDF_PAGE_HEIGHT - PDF_MARGIN_TOP;

  const commitPage = () => {
    if (currentOps.length > 0) {
      pageStreams.push(currentOps);
      currentOps = [];
    }
  };

  const startContinuationPage = (sectionSubtitle: string) => {
    commitPage();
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
    const leftText = `BuildCore  •  ${sectionSubtitle}`;
    const leftLines = wrapPdfText(leftText, PDF_CONTENT_WIDTH - 155, 8.2, true);
    currentOps.push(
      drawPdfText(leftLines[0], PDF_MARGIN_X, cursorY, 8.2, "F2", PDF_COLORS.text)
    );
    const genTxt = `${labels.generatedAt}: ${generatedStr}`;
    const gw = measurePdfTextWidth(genTxt, 7.6, false);
    currentOps.push(
      drawPdfText(
        genTxt,
        PDF_MARGIN_X + PDF_CONTENT_WIDTH - gw,
        cursorY,
        7.6,
        "F1",
        PDF_COLORS.muted
      )
    );
    cursorY -= 12;
  };

  // =========================================================================
  // PAGE 1: BRAND HEADER, SCOPE/FILTERS, DEFINITIONS, KPI CARDS (+ READINESS)
  // =========================================================================
  currentOps.push(
    drawPdfRect(
      PDF_MARGIN_X,
      cursorY - 3.5,
      PDF_CONTENT_WIDTH,
      3.5,
      PDF_COLORS.cobalt
    )
  );
  cursorY -= 15;

  // Existing BuildCore Brand Header (no invented logo shapes)
  currentOps.push(
    drawPdfText("BuildCore", PDF_MARGIN_X, cursorY, 10, "F2", PDF_COLORS.cobalt)
  );
  const subX = PDF_MARGIN_X + measurePdfTextWidth("BuildCore", 10, true) + 6;
  currentOps.push(
    drawPdfText(
      `— ${labels.brandSubtitle}`,
      subX,
      cursorY,
      8.2,
      "F1",
      PDF_COLORS.muted
    )
  );
  const genRight = `${labels.generatedAt}: ${generatedStr}`;
  const genRightW = measurePdfTextWidth(genRight, 8, false);
  currentOps.push(
    drawPdfText(
      genRight,
      PDF_MARGIN_X + PDF_CONTENT_WIDTH - genRightW,
      cursorY,
      8,
      "F1",
      PDF_COLORS.muted
    )
  );
  cursorY -= 17;

  // Report Title
  const titleLines = wrapPdfText(reportTitle, PDF_CONTENT_WIDTH, 13.5, true);
  for (const tl of titleLines) {
    currentOps.push(
      drawPdfText(tl, PDF_MARGIN_X, cursorY, 13.5, "F2", PDF_COLORS.text)
    );
    cursorY -= 15;
  }

  // Scope & Active Filters Context Box
  const scopeMetaLine = `${labels.scopeLabel}: ${scopeSummaryStr}  •  ${labels.periodLabel}: ${periodText}`;
  const filtersMetaLine =
    activeFiltersList.length > 0
      ? `${labels.filtersLabel}: ${activeFiltersList.join("  |  ")}`
      : `${labels.filtersLabel}: ${labels.noFiltersApplied}`;

  const scopeMetaLines = wrapPdfText(scopeMetaLine, PDF_CONTENT_WIDTH - 16, 8, true);
  const filtersMetaLines = wrapPdfText(filtersMetaLine, PDF_CONTENT_WIDTH - 16, 7.6, false);
  const ctxH =
    10 + scopeMetaLines.length * 10 + filtersMetaLines.length * 9.5 + 3;
  const ctxBot = cursorY - ctxH;

  currentOps.push(
    drawPdfRect(
      PDF_MARGIN_X,
      ctxBot,
      PDF_CONTENT_WIDTH,
      ctxH,
      PDF_COLORS.headerBg,
      PDF_COLORS.border,
      0.55
    )
  );
  let cy = cursorY - 11;
  for (const sl of scopeMetaLines) {
    currentOps.push(
      drawPdfText(sl, PDF_MARGIN_X + 8, cy, 8, "F2", PDF_COLORS.text)
    );
    cy -= 10;
  }
  cy -= 1.5;
  for (const fl of filtersMetaLines) {
    currentOps.push(
      drawPdfText(
        fl,
        PDF_MARGIN_X + 8,
        cy,
        7.6,
        "F1",
        activeFiltersList.length > 0 ? PDF_COLORS.cobalt : PDF_COLORS.muted
      )
    );
    cy -= 9.5;
  }
  cursorY = ctxBot - 10;

  // Methodological Definitions & Interpretation Notes Box
  const methodWrapped = labels.methodBullets.map((b) =>
    wrapPdfText(`• ${b}`, PDF_CONTENT_WIDTH - 18, 7.1, false)
  );
  const methodLinesCount = methodWrapped.reduce((acc, ls) => acc + ls.length, 0);
  const methodBoxH = 19 + methodLinesCount * 9;
  const methodBot = cursorY - methodBoxH;

  currentOps.push(
    drawPdfRect(
      PDF_MARGIN_X,
      methodBot,
      PDF_CONTENT_WIDTH,
      methodBoxH,
      PDF_COLORS.cobaltBg,
      PDF_COLORS.border,
      0.5
    )
  );
  let my = cursorY - 11;
  currentOps.push(
    drawPdfText(
      labels.methodTitle,
      PDF_MARGIN_X + 8,
      my,
      7.6,
      "F2",
      PDF_COLORS.cobalt
    )
  );
  my -= 10.5;
  for (const lines of methodWrapped) {
    for (const l of lines) {
      currentOps.push(
        drawPdfText(l, PDF_MARGIN_X + 8, my, 7.1, "F1", PDF_COLORS.textSecondary)
      );
      my -= 9;
    }
  }
  cursorY = methodBot - 12;

  // Empty Filter Guard
  if (summary.totalProjectsCount === 0) {
    const emptyH = 44;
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
    const mw = measurePdfTextWidth(labels.emptyProjectsNotice, 9, false);
    currentOps.push(
      drawPdfText(
        labels.emptyProjectsNotice,
        PDF_MARGIN_X + (PDF_CONTENT_WIDTH - mw) / 2,
        cursorY - emptyH / 2 - 3,
        9,
        "F1",
        PDF_COLORS.muted
      )
    );
    commitPage();
  } else {
    // Section 1: KPI Cards
    currentOps.push(
      drawPdfText(
        labels.sectionKpis,
        PDF_MARGIN_X,
        cursorY,
        9.2,
        "F2",
        PDF_COLORS.text
      )
    );
    cursorY -= 8;

    const isBalancePos =
      summary.balanceVsBudget !== null && summary.balanceVsBudget >= 0;
    const isPotentialPos =
      summary.selectedVsNextEligibleDelta !== null &&
      summary.selectedVsNextEligibleDelta >= 0;
    const catCovPct =
      summary.totalActiveCategoriesCount > 0
        ? Math.round(
            (summary.categoriesWithCompleteQuoteCount /
              summary.totalActiveCategoriesCount) *
              100
          )
        : 0;

    // KPI Row 1 (4 cards)
    const row1Cards: ReportKpiCard[] = [
      {
        label: labels.kpiBudget,
        value: formatCurrency(summary.totalBudget),
        valueColor: PDF_COLORS.text,
        meta: `Mat: ${formatCurrency(summary.totalMaterialBudget)} • Equip: ${formatCurrency(summary.totalEquipmentFuelBudget)}`,
      },
      {
        label: labels.kpiQuoted,
        tag: `${summary.quotedProjectsCount}/${summary.totalProjectsCount} ${labels.projectsWord}`,
        tagColor: PDF_COLORS.cobalt,
        value:
          summary.totalQuotedConsolidated !== null
            ? formatCurrency(summary.totalQuotedConsolidated)
            : labels.stateAwaitingComplete,
        valueColor:
          summary.totalQuotedConsolidated !== null
            ? PDF_COLORS.text
            : PDF_COLORS.muted,
        meta:
          summary.totalQuotedConsolidated !== null
            ? `Mat: ${formatCurrency(summary.totalMaterialsSubtotal)} • Frete: ${formatCurrency(summary.totalFreightTotal)}`
            : labels.stateAwaitingComplete,
      },
      {
        label: labels.kpiCommitted,
        tag: labels.tagAwardedOnly,
        tagColor: PDF_COLORS.emerald,
        value:
          summary.awardedCommittedTotal !== null
            ? formatCurrency(summary.awardedCommittedTotal)
            : labels.stateNoAwarded,
        valueColor:
          summary.awardedCommittedTotal !== null
            ? PDF_COLORS.emerald
            : PDF_COLORS.muted,
        meta:
          summary.awardedCommittedTotal !== null
            ? `${summary.awardedProjectsWithQuotesCount} ${labels.projectsWord} • ${labels.tagEstimatedNote}`
            : labels.noAwardedDesc,
      },
      {
        label: labels.kpiBalance,
        tag: `${labels.tagQuotedScope} (${summary.quotedProjectsCount})`,
        tagColor: isBalancePos ? PDF_COLORS.emerald : PDF_COLORS.amberDark,
        value:
          summary.balanceVsBudget !== null
            ? `${summary.balanceVsBudget > 0 ? "+" : ""}${formatCurrency(summary.balanceVsBudget)}`
            : labels.stateAwaitingComplete,
        valueColor:
          summary.balanceVsBudget === null
            ? PDF_COLORS.muted
            : isBalancePos
              ? PDF_COLORS.emerald
              : PDF_COLORS.amberDark,
        meta:
          summary.balanceVsBudgetPercent !== null
            ? `${Math.abs(summary.balanceVsBudgetPercent).toFixed(1)}% ${isBalancePos ? labels.underBudgetMargin : labels.overBudgetVariance}`
            : labels.stateAwaitingComplete,
      },
    ];

    cursorY = drawReportKpiRow(currentOps, cursorY, row1Cards) - 8;

    // KPI Row 2 (3 cards: Potential Savings, Realized Savings, Complete Quote Coverage)
    const potentialMetaParts: string[] = [];
    if (summary.selectedVsNextEligibleDelta !== null) {
      potentialMetaParts.push(
        `${summary.comparableCategoriesCount} ${labels.comparableCatMeta}`
      );
    } else {
      potentialMetaParts.push(labels.stateAwaitingTwo);
    }
    if (
      summary.manualSelectionDeltaVsLowest !== null &&
      summary.manualSelectionDeltaVsLowest > 0
    ) {
      potentialMetaParts.push(
        `${labels.manualPremiumMeta} +${formatCurrency(summary.manualSelectionDeltaVsLowest)}`
      );
    }
    if (summary.partialManualSelectionsCount > 0) {
      potentialMetaParts.push(
        `${summary.partialManualSelectionsCount} ${labels.partialManualMeta}`
      );
    }

    const realizedMeta =
      summary.awardedQuoteBasedDelta !== null
        ? `${labels.stateNoPaymentDesc} ${labels.awardedQuoteRef} ${summary.awardedQuoteBasedDelta > 0 ? "+" : ""}${formatCurrency(summary.awardedQuoteBasedDelta)}`
        : labels.stateNoPaymentDesc;

    const row2Cards: ReportKpiCard[] = [
      {
        label: labels.kpiPotential,
        tag: labels.tagPotential,
        tagColor: PDF_COLORS.cyan,
        value:
          summary.selectedVsNextEligibleDelta !== null
            ? `${summary.selectedVsNextEligibleDelta > 0 ? "+" : ""}${formatCurrency(summary.selectedVsNextEligibleDelta)}`
            : labels.stateAwaitingTwo,
        valueColor:
          summary.selectedVsNextEligibleDelta === null
            ? PDF_COLORS.muted
            : isPotentialPos
              ? PDF_COLORS.cyan
              : PDF_COLORS.amberDark,
        meta: potentialMetaParts.join(" • "),
        tintBg:
          summary.selectedVsNextEligibleDelta !== null && isPotentialPos
            ? PDF_COLORS.cobaltBg
            : PDF_COLORS.white,
      },
      {
        label: labels.kpiRealized,
        tag: labels.tagUnavailable,
        tagColor: PDF_COLORS.muted,
        value: labels.stateNoPayment,
        valueColor: PDF_COLORS.muted,
        meta: realizedMeta,
        tintBg: PDF_COLORS.altBg,
      },
      {
        label: labels.kpiCoverage,
        value:
          summary.totalActiveCategoriesCount > 0
            ? `${summary.categoriesWithCompleteQuoteCount}/${summary.totalActiveCategoriesCount} (${catCovPct}%)`
            : labels.pendingQuote,
        valueColor:
          summary.totalActiveCategoriesCount > 0
            ? PDF_COLORS.cobalt
            : PDF_COLORS.muted,
        meta: `${labels.ofActiveCats} • ${summary.projectsWithCompleteQuoteCount}/${summary.totalProjectsCount} ${labels.projectsWithQuotes} (${summary.fullyQuotedProjectsCount} ${labels.projectsFullyQuoted})`,
      },
    ];

    cursorY = drawReportKpiRow(currentOps, cursorY, row2Cards) - 10;

    // For Individual Project Report: render Operational Material Check Readiness on Page 1
    if (mode === "project" && singleProject) {
      if (cursorY - 86 < MIN_BODY_Y) {
        startContinuationPage(labels.sectionReadiness);
      }
      cursorY =
        drawOperationalReadinessBlock(currentOps, cursorY, singleProject, labels) -
        10;
    }

    // =========================================================================
    // PAGE 2: VISUAL CHARTS (BUDGET VS QUOTED + BREAKDOWN + TEMPORAL EVOLUTION)
    // =========================================================================
    startContinuationPage(labels.sectionCharts);

    const topChartsHeight = 278;
    const leftChartW = Math.round(PDF_CONTENT_WIDTH * 0.59);
    const gapBetweenCharts = 10;
    const rightPanelW = PDF_CONTENT_WIDTH - leftChartW - gapBetweenCharts;

    drawBudgetVsQuotedVectorChart(
      currentOps,
      PDF_MARGIN_X,
      cursorY,
      leftChartW,
      topChartsHeight,
      summary.projects,
      labels
    );

    drawPortfolioBreakdownPanel(
      currentOps,
      PDF_MARGIN_X + leftChartW + gapBetweenCharts,
      cursorY,
      rightPanelW,
      topChartsHeight,
      summary,
      labels
    );

    cursorY -= topChartsHeight + 12;

    const temporalHeight = Math.max(125, cursorY - MIN_BODY_Y);
    drawTemporalEvolutionBlock(
      currentOps,
      cursorY,
      temporalHeight,
      summary,
      locale,
      labels
    );

    // =========================================================================
    // PAGE 3+: DETAILED TABLES (PROJECT PERFORMANCE + CATEGORY COMPARISONS)
    // =========================================================================
    startContinuationPage(labels.sectionProjectTable);

    // Table 1: Financial Performance by Project
    const projCols: {
      label: string;
      w: number;
      align: "left" | "center" | "right";
    }[] = [
      { label: labels.colProject, w: 220, align: "left" },
      { label: labels.colCoverage, w: 82, align: "center" },
      { label: labels.colBudget, w: 112, align: "right" },
      { label: labels.colQuoted, w: 116, align: "right" },
      { label: labels.colVariance, w: 136, align: "right" },
      {
        label: labels.colPotential,
        w: PDF_CONTENT_WIDTH - (220 + 82 + 112 + 116 + 136),
        align: "right",
      },
    ];

    const drawProjectTableHeader = () => {
      currentOps.push(
        drawPdfText(
          labels.sectionProjectTable,
          PDF_MARGIN_X,
          cursorY,
          9.2,
          "F2",
          PDF_COLORS.text
        )
      );
      cursorY -= 8;
      const hh = 21;
      currentOps.push(
        drawPdfRect(
          PDF_MARGIN_X,
          cursorY - hh,
          PDF_CONTENT_WIDTH,
          hh,
          PDF_COLORS.headerBg,
          PDF_COLORS.border,
          0.55
        )
      );
      let x = PDF_MARGIN_X;
      for (const c of projCols) {
        if (x > PDF_MARGIN_X) {
          currentOps.push(
            drawPdfLine(x, cursorY - hh, x, cursorY, PDF_COLORS.border, 0.35)
          );
        }
        const tw = measurePdfTextWidth(c.label, 7.3, true);
        let tx = x + 5;
        if (c.align === "right") tx = x + c.w - 5 - tw;
        else if (c.align === "center") tx = x + (c.w - tw) / 2;
        currentOps.push(
          drawPdfText(
            c.label,
            tx,
            cursorY - hh + 7,
            7.3,
            "F2",
            PDF_COLORS.textSecondary
          )
        );
        x += c.w;
      }
      cursorY -= hh;
    };

    drawProjectTableHeader();

    summary.projects.forEach((entry, idx) => {
      const { project, analytics } = entry;
      const under = entry.budgetPosition === "under";
      const covBadge =
        entry.quoteCoverageStatus === "complete"
          ? labels.badgeFull
          : entry.quoteCoverageStatus === "partial"
            ? labels.badgePartial
            : labels.badgeUnquoted;

      const cells: { text: string; bold: boolean; color: PdfRgb }[] = [
        {
          text: `${project.name} (${project.revision} • ${getStatusLabel(project.status, locale)})`,
          bold: true,
          color: PDF_COLORS.text,
        },
        {
          text: `${entry.completeCategoriesCount}/${analytics.activeCategoriesCount} (${covBadge})`,
          bold: false,
          color:
            entry.quoteCoverageStatus === "complete"
              ? PDF_COLORS.emerald
              : entry.quoteCoverageStatus === "partial"
                ? PDF_COLORS.amber
                : PDF_COLORS.muted,
        },
        {
          text: `${formatCurrency(analytics.totalBudget)} (Mat: ${formatCurrency(analytics.materialBudget)})`,
          bold: false,
          color: PDF_COLORS.text,
        },
        {
          text:
            analytics.consolidatedProjectTotal !== null
              ? `${formatCurrency(analytics.consolidatedProjectTotal)} (Frete: ${formatCurrency(analytics.consolidatedFreightTotal)})`
              : labels.stateAwaitingComplete,
          bold: analytics.consolidatedProjectTotal !== null,
          color:
            analytics.consolidatedProjectTotal !== null
              ? PDF_COLORS.text
              : PDF_COLORS.muted,
        },
        {
          text:
            analytics.balanceVsBudget !== null
              ? `${analytics.balanceVsBudget > 0 ? "+" : ""}${formatCurrency(analytics.balanceVsBudget)} (${formatPercent(analytics.balanceVsBudgetPercent)}) • ${under ? labels.badgeUnder : labels.badgeOver}`
              : labels.pendingQuote,
          bold: analytics.balanceVsBudget !== null,
          color:
            analytics.balanceVsBudget === null
              ? PDF_COLORS.muted
              : under
                ? PDF_COLORS.emerald
                : PDF_COLORS.amberDark,
        },
        {
          text:
            entry.reliablePotentialSavings !== null
              ? `${entry.reliablePotentialSavings > 0 ? "+" : ""}${formatCurrency(entry.reliablePotentialSavings)} (${entry.comparableCategoriesCount} cat.)`
              : labels.needsTwoShort,
          bold: entry.reliablePotentialSavings !== null,
          color:
            entry.reliablePotentialSavings === null
              ? PDF_COLORS.muted
              : entry.reliablePotentialSavings >= 0
                ? PDF_COLORS.cyan
                : PDF_COLORS.amberDark,
        },
      ];

      const wrapped = cells.map((cell, ci) => ({
        ...cell,
        lines: wrapPdfText(cell.text, projCols[ci].w - 10, 7.5, cell.bold),
      }));
      const rh = Math.max(...wrapped.map((w) => w.lines.length), 1) * 9.8 + 8;

      if (cursorY - rh < MIN_BODY_Y) {
        startContinuationPage(labels.sectionProjectTable);
        drawProjectTableHeader();
      }

      const rTop = cursorY;
      const rBot = rTop - rh;
      currentOps.push(
        drawPdfRect(
          PDF_MARGIN_X,
          rBot,
          PDF_CONTENT_WIDTH,
          rh,
          idx % 2 === 1 ? PDF_COLORS.altBg : PDF_COLORS.white,
          PDF_COLORS.borderLight,
          0.4
        )
      );
      let x = PDF_MARGIN_X;
      wrapped.forEach((cell, ci) => {
        const col = projCols[ci];
        if (x > PDF_MARGIN_X) {
          currentOps.push(
            drawPdfLine(x, rBot, x, rTop, PDF_COLORS.borderLight, 0.35)
          );
        }
        let ly = rTop - 4 - 7.5 + 1;
        for (const line of cell.lines) {
          const tw = measurePdfTextWidth(line, 7.5, cell.bold);
          let tx = x + 5;
          if (col.align === "right") tx = x + col.w - 5 - tw;
          else if (col.align === "center") tx = x + (col.w - tw) / 2;
          currentOps.push(
            drawPdfText(line, tx, ly, 7.5, cell.bold ? "F2" : "F1", cell.color)
          );
          ly -= 9.8;
        }
        x += col.w;
      });
      cursorY = rBot;
    });

    cursorY -= 16;

    // Table 2: Selected Offer vs Next Eligible Offer by Category
    const catCols: {
      label: string;
      w: number;
      align: "left" | "center" | "right";
    }[] = [
      { label: labels.colProjectCat, w: 205, align: "left" },
      { label: labels.colComplete, w: 66, align: "center" },
      { label: labels.colSelected, w: 146, align: "right" },
      { label: labels.colNextOffer, w: 140, align: "right" },
      { label: labels.colDelta, w: 122, align: "right" },
      {
        label: labels.colSpread,
        w: PDF_CONTENT_WIDTH - (205 + 66 + 146 + 140 + 122),
        align: "right",
      },
    ];

    const drawCategoryTableHeader = () => {
      if (cursorY - 56 < MIN_BODY_Y) {
        startContinuationPage(labels.sectionCategoryTable);
      }
      currentOps.push(
        drawPdfText(
          labels.sectionCategoryTable,
          PDF_MARGIN_X,
          cursorY,
          9.2,
          "F2",
          PDF_COLORS.text
        )
      );
      cursorY -= 8;
      const hh = 21;
      currentOps.push(
        drawPdfRect(
          PDF_MARGIN_X,
          cursorY - hh,
          PDF_CONTENT_WIDTH,
          hh,
          PDF_COLORS.headerBg,
          PDF_COLORS.border,
          0.55
        )
      );
      let x = PDF_MARGIN_X;
      for (const c of catCols) {
        if (x > PDF_MARGIN_X) {
          currentOps.push(
            drawPdfLine(x, cursorY - hh, x, cursorY, PDF_COLORS.border, 0.35)
          );
        }
        const tw = measurePdfTextWidth(c.label, 7.3, true);
        let tx = x + 5;
        if (c.align === "right") tx = x + c.w - 5 - tw;
        else if (c.align === "center") tx = x + (c.w - tw) / 2;
        currentOps.push(
          drawPdfText(
            c.label,
            tx,
            cursorY - hh + 7,
            7.3,
            "F2",
            PDF_COLORS.textSecondary
          )
        );
        x += c.w;
      }
      cursorY -= hh;
    };

    drawCategoryTableHeader();

    if (summary.categoryRows.length === 0) {
      const eh = 30;
      currentOps.push(
        drawPdfRect(
          PDF_MARGIN_X,
          cursorY - eh,
          PDF_CONTENT_WIDTH,
          eh,
          PDF_COLORS.altBg,
          PDF_COLORS.border,
          0.45
        )
      );
      const ew = measurePdfTextWidth(labels.emptyCategoriesNotice, 8, false);
      currentOps.push(
        drawPdfText(
          labels.emptyCategoriesNotice,
          PDF_MARGIN_X + (PDF_CONTENT_WIDTH - ew) / 2,
          cursorY - eh / 2 - 2.5,
          8,
          "F1",
          PDF_COLORS.muted
        )
      );
    } else {
      const renderCatRow = (row: CategoryComparisonDetail, idx: number) => {
        const selectedStr = row.chosenVendor
          ? `${formatCurrency(row.chosenVendor.totalQuote)} • ${row.chosenVendor.name} [${row.selectionMode === "manual" ? (row.chosenIsComplete ? labels.badgeManual : labels.partialManualCell) : labels.badgeAuto}]`
          : labels.stateAwaitingComplete;

        const nextStr = row.nextEligibleOffer
          ? `${formatCurrency(row.nextEligibleOffer.totalQuote)} • ${row.nextEligibleOffer.name}`
          : row.completeVendorsCount === 1
            ? labels.awaitingSecond
            : labels.pendingQuote;

        let deltaStr: string;
        let deltaColor: PdfRgb;
        if (row.deltaVsNextEligible !== null) {
          deltaStr = `${row.deltaVsNextEligible > 0 ? "+" : ""}${formatCurrency(row.deltaVsNextEligible)}`;
          deltaColor =
            row.deltaVsNextEligible >= 0
              ? PDF_COLORS.emerald
              : PDF_COLORS.amberDark;
        } else if (row.selectionMode === "manual" && !row.chosenIsComplete) {
          deltaStr = labels.partialManualCell;
          deltaColor = PDF_COLORS.amber;
        } else if (row.completeVendorsCount === 1) {
          deltaStr = labels.awaitingSecond;
          deltaColor = PDF_COLORS.muted;
        } else {
          deltaStr = labels.stateAwaitingComplete;
          deltaColor = PDF_COLORS.muted;
        }

        const cells: { text: string; bold: boolean; color: PdfRgb }[] = [
          {
            text:
              singleProject !== null
                ? row.category
                : `${row.category} — ${row.projectName}`,
            bold: true,
            color: PDF_COLORS.text,
          },
          {
            text: `${row.completeVendorsCount}/${row.totalVendorsCount}`,
            bold: true,
            color:
              row.completeVendorsCount >= 2
                ? PDF_COLORS.emerald
                : row.completeVendorsCount === 1
                  ? PDF_COLORS.cobalt
                  : PDF_COLORS.muted,
          },
          {
            text: selectedStr,
            bold: Boolean(row.chosenVendor),
            color: row.chosenVendor ? PDF_COLORS.text : PDF_COLORS.muted,
          },
          {
            text: nextStr,
            bold: false,
            color: row.nextEligibleOffer
              ? PDF_COLORS.textSecondary
              : PDF_COLORS.muted,
          },
          {
            text: deltaStr,
            bold: row.deltaVsNextEligible !== null,
            color: deltaColor,
          },
          {
            text:
              row.spreadHighestMinusLowest !== null
                ? formatCurrency(row.spreadHighestMinusLowest)
                : labels.needsTwoShort,
            bold: row.spreadHighestMinusLowest !== null,
            color:
              row.spreadHighestMinusLowest !== null
                ? PDF_COLORS.text
                : PDF_COLORS.muted,
          },
        ];

        const wrapped = cells.map((cell, ci) => ({
          ...cell,
          lines: wrapPdfText(cell.text, catCols[ci].w - 10, 7.3, cell.bold),
        }));
        const rh = Math.max(...wrapped.map((w) => w.lines.length), 1) * 9.5 + 7.5;

        if (cursorY - rh < MIN_BODY_Y) {
          startContinuationPage(labels.sectionCategoryTable);
          drawCategoryTableHeader();
        }

        const rTop = cursorY;
        const rBot = rTop - rh;
        currentOps.push(
          drawPdfRect(
            PDF_MARGIN_X,
            rBot,
            PDF_CONTENT_WIDTH,
            rh,
            idx % 2 === 1 ? PDF_COLORS.altBg : PDF_COLORS.white,
            PDF_COLORS.borderLight,
            0.38
          )
        );

        let x = PDF_MARGIN_X;
        wrapped.forEach((cell, ci) => {
          const col = catCols[ci];
          if (x > PDF_MARGIN_X) {
            currentOps.push(
              drawPdfLine(x, rBot, x, rTop, PDF_COLORS.borderLight, 0.35)
            );
          }
          let ly = rTop - 3.8 - 7.3 + 1;
          for (const line of cell.lines) {
            const tw = measurePdfTextWidth(line, 7.3, cell.bold);
            let tx = x + 5;
            if (col.align === "right") tx = x + col.w - 5 - tw;
            else if (col.align === "center") tx = x + (col.w - tw) / 2;
            currentOps.push(
              drawPdfText(line, tx, ly, 7.3, cell.bold ? "F2" : "F1", cell.color)
            );
            ly -= 9.5;
          }
          x += col.w;
        });

        cursorY = rBot;
      };

      summary.categoryRows.forEach(renderCatRow);
    }

    commitPage();
  }

  // Stamp clean footers & pagination on every page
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
        labels.footerText,
        PDF_MARGIN_X,
        FOOTER_Y,
        7.1,
        "F1",
        PDF_COLORS.muted
      )
    );
    const pgLabel = labels.pageOf(idx + 1, totalPages);
    const pgW = measurePdfTextWidth(pgLabel, 7.5, true);
    ops.push(
      drawPdfText(
        pgLabel,
        PDF_MARGIN_X + PDF_CONTENT_WIDTH - pgW,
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
    fileName: buildReportFileName(
      mode,
      selectedProjectName ?? singleProject?.project.name,
      generatedAt
    ),
    pageCount: totalPages,
    projectsCount: summary.totalProjectsCount,
  };
}

export function triggerAnalyticsPdfDownload(
  result: AnalyticsPdfReportResult
): void {
  triggerPdfBlobDownload(result.bytes, result.fileName);
}
