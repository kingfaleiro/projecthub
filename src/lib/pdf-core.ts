export type PdfLocale = "pt-BR" | "en";

// A4 Landscape in PDF points (1 pt = 1/72 in)
export const PDF_PAGE_WIDTH = 841.89;
export const PDF_PAGE_HEIGHT = 595.28;
export const PDF_MARGIN_X = 28;
export const PDF_MARGIN_TOP = 28;
export const PDF_MARGIN_BOTTOM = 30;
export const PDF_CONTENT_WIDTH = PDF_PAGE_WIDTH - PDF_MARGIN_X * 2; // 785.89 pt

export type PdfRgb = [number, number, number];

export const PDF_COLORS = {
  text: [0.06, 0.09, 0.16] as PdfRgb, // #0F172A
  textSecondary: [0.2, 0.25, 0.33] as PdfRgb, // #334155
  muted: [0.39, 0.45, 0.55] as PdfRgb, // #64748B
  cobalt: [0.15, 0.39, 0.92] as PdfRgb, // #2563EB
  cobaltBg: [0.94, 0.96, 1.0] as PdfRgb, // #EFF6FF
  emerald: [0.02, 0.47, 0.34] as PdfRgb, // #047857
  emeraldBg: [0.93, 0.99, 0.96] as PdfRgb, // #ECFDF5
  amber: [0.71, 0.33, 0.04] as PdfRgb, // #B45309
  amberDark: [0.57, 0.25, 0.05] as PdfRgb, // #92400E
  amberBg: [1.0, 0.98, 0.91] as PdfRgb, // #FFFBEB
  rose: [0.75, 0.07, 0.24] as PdfRgb, // #BE123C
  cyan: [0.05, 0.45, 0.56] as PdfRgb, // #0E7490
  headerBg: [0.95, 0.96, 0.98] as PdfRgb, // #F1F5F9
  altBg: [0.98, 0.99, 1.0] as PdfRgb, // #F8FAFC
  white: [1, 1, 1] as PdfRgb,
  darkBg: [0.06, 0.09, 0.16] as PdfRgb, // #0F172A
  border: [0.82, 0.86, 0.91] as PdfRgb, // #CBD5E1
  borderLight: [0.91, 0.93, 0.95] as PdfRgb, // #E2E8F0
};

// Standard Adobe AFM Helvetica widths in 1/1000 em units
const HELVETICA_WIDTHS: Record<string, number> = {
  " ": 278,
  "!": 278,
  '"': 355,
  "#": 556,
  "$": 556,
  "%": 889,
  "&": 667,
  "'": 191,
  "(": 333,
  ")": 333,
  "*": 389,
  "+": 584,
  ",": 278,
  "-": 333,
  ".": 278,
  "/": 278,
  "0": 556,
  "1": 556,
  "2": 556,
  "3": 556,
  "4": 556,
  "5": 556,
  "6": 556,
  "7": 556,
  "8": 556,
  "9": 556,
  ":": 278,
  ";": 278,
  "<": 584,
  "=": 584,
  ">": 584,
  "?": 556,
  "@": 1015,
  A: 667,
  B: 667,
  C: 722,
  D: 722,
  E: 667,
  F: 611,
  G: 778,
  H: 722,
  I: 278,
  J: 500,
  K: 667,
  L: 556,
  M: 833,
  N: 722,
  O: 778,
  P: 667,
  Q: 778,
  R: 722,
  S: 667,
  T: 611,
  U: 722,
  V: 667,
  W: 944,
  X: 667,
  Y: 667,
  Z: 611,
  "[": 278,
  "\\": 278,
  "]": 278,
  "^": 469,
  _: 556,
  "`": 333,
  a: 556,
  b: 556,
  c: 500,
  d: 556,
  e: 556,
  f: 278,
  g: 556,
  h: 556,
  i: 222,
  j: 222,
  k: 500,
  l: 222,
  m: 833,
  n: 556,
  o: 556,
  p: 556,
  q: 556,
  r: 333,
  s: 500,
  t: 278,
  u: 556,
  v: 500,
  w: 722,
  x: 500,
  y: 500,
  z: 500,
  "{": 334,
  "|": 260,
  "}": 334,
  "~": 584,
  "•": 350,
  "–": 556,
  "—": 1000,
};

// Unicode -> WinAnsi single-byte mapping for characters outside 0x20..0x7E & 0xA0..0xFF
const WINANSI_SPECIAL: Record<number, number> = {
  0x20ac: 0x80,
  0x201a: 0x82,
  0x0192: 0x83,
  0x201e: 0x84,
  0x2026: 0x85,
  0x2020: 0x86,
  0x2021: 0x87,
  0x02c6: 0x88,
  0x2030: 0x89,
  0x0160: 0x8a,
  0x2039: 0x8b,
  0x0152: 0x8c,
  0x017d: 0x8e,
  0x2018: 0x91,
  0x2019: 0x92,
  0x201c: 0x93,
  0x201d: 0x94,
  0x2022: 0x95,
  0x2013: 0x96,
  0x2014: 0x97,
  0x02dc: 0x98,
  0x2122: 0x99,
  0x0161: 0x9a,
  0x203a: 0x9b,
  0x0153: 0x9c,
  0x017e: 0x9e,
  0x0178: 0x9f,
};

export function sanitizeForPdf(input: string): string {
  return input
    .replace(/\r\n|\r|\n/g, " ")
    .replace(/\u2212/g, "-")
    .replace(/\u2605/g, "*")
    .replace(/\u2713/g, "")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function encodePdfWinAnsiLiteral(text: string): string {
  const clean = sanitizeForPdf(text);
  let out = "(";
  for (let i = 0; i < clean.length; i++) {
    const code = clean.charCodeAt(i);
    let byte: number | null = null;

    if (code >= 0x20 && code <= 0x7e) {
      byte = code;
    } else if (code >= 0xa0 && code <= 0xff) {
      byte = code;
    } else if (WINANSI_SPECIAL[code] !== undefined) {
      byte = WINANSI_SPECIAL[code];
    } else {
      const decomposed = clean[i]
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
      if (decomposed.length > 0) {
        const fbCode = decomposed.charCodeAt(0);
        byte = fbCode >= 0x20 && fbCode <= 0x7e ? fbCode : 0x3f;
      } else {
        byte = 0x3f;
      }
    }

    if (byte === 0x28 || byte === 0x29 || byte === 0x5c) {
      out += "\\" + String.fromCharCode(byte);
    } else if (byte >= 0x20 && byte <= 0x7e) {
      out += String.fromCharCode(byte);
    } else {
      out += "\\" + byte.toString(8).padStart(3, "0");
    }
  }
  out += ")";
  return out;
}

export function measurePdfTextWidth(
  text: string,
  fontSize: number,
  bold = false
): number {
  const clean = sanitizeForPdf(text);
  let units = 0;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (HELVETICA_WIDTHS[ch] !== undefined) {
      units += HELVETICA_WIDTHS[ch];
    } else {
      const base = ch.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      units += HELVETICA_WIDTHS[base] ?? 580;
    }
  }
  const boldFactor = bold ? 1.055 : 1.0;
  return (units / 1000) * fontSize * boldFactor;
}

/**
 * Word-wraps text cleanly to fit inside maxWidth without truncating content.
 * Splits long unbroken tokens at character boundaries if needed.
 */
export function wrapPdfText(
  text: string,
  maxWidth: number,
  fontSize: number,
  bold = false
): string[] {
  const clean = sanitizeForPdf(text);
  if (!clean) return [""];

  const safeWidth = Math.max(12, maxWidth);
  const words = clean.split(" ");
  const lines: string[] = [];
  let current = "";

  const pushSplitToken = (token: string) => {
    let chunk = "";
    for (let i = 0; i < token.length; i++) {
      const candidate = chunk + token[i];
      if (chunk && measurePdfTextWidth(candidate, fontSize, bold) > safeWidth) {
        lines.push(chunk);
        chunk = token[i];
      } else {
        chunk = candidate;
      }
    }
    if (chunk) {
      current = chunk;
    }
  };

  for (const word of words) {
    if (!current) {
      if (measurePdfTextWidth(word, fontSize, bold) <= safeWidth) {
        current = word;
      } else {
        pushSplitToken(word);
      }
      continue;
    }

    const candidate = `${current} ${word}`;
    if (measurePdfTextWidth(candidate, fontSize, bold) <= safeWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = "";
      if (measurePdfTextWidth(word, fontSize, bold) <= safeWidth) {
        current = word;
      } else {
        pushSplitToken(word);
      }
    }
  }

  if (current) {
    lines.push(current);
  }

  return lines.length > 0 ? lines : [""];
}

export function pdfRgbFill(color: PdfRgb): string {
  return `${color[0].toFixed(3)} ${color[1].toFixed(3)} ${color[2].toFixed(3)} rg`;
}

export function pdfRgbStroke(color: PdfRgb): string {
  return `${color[0].toFixed(3)} ${color[1].toFixed(3)} ${color[2].toFixed(3)} RG`;
}

export function drawPdfText(
  text: string,
  x: number,
  y: number,
  fontSize: number,
  fontKey: "F1" | "F2",
  color: PdfRgb
): string {
  return [
    pdfRgbFill(color),
    `BT /${fontKey} ${fontSize.toFixed(2)} Tf 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm ${encodePdfWinAnsiLiteral(text)} Tj ET`,
  ].join("\n");
}

export function drawPdfRect(
  x: number,
  y: number,
  w: number,
  h: number,
  fill?: PdfRgb,
  stroke?: PdfRgb,
  lineWidth = 0.5
): string {
  const parts: string[] = [];
  if (fill) parts.push(pdfRgbFill(fill));
  if (stroke) {
    parts.push(`${lineWidth.toFixed(2)} w`);
    parts.push(pdfRgbStroke(stroke));
  }
  const op = fill && stroke ? "B" : fill ? "f" : "S";
  parts.push(
    `${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re ${op}`
  );
  return parts.join("\n");
}

export function drawPdfLine(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  stroke: PdfRgb,
  lineWidth = 0.5
): string {
  return [
    `${lineWidth.toFixed(2)} w`,
    pdfRgbStroke(stroke),
    `${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`,
  ].join("\n");
}

export function formatPdfTimestamp(date: Date, locale: PdfLocale): string {
  try {
    return new Intl.DateTimeFormat(locale === "pt-BR" ? "pt-BR" : "en-US", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 16).replace("T", " ");
  }
}

export function slugifyPdfFilenamePart(str: string, maxLen = 40): string {
  return (
    str
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, maxLen) || "Export"
  );
}

/**
 * Serializes an array of per-page PDF operator lists into a valid PDF 1.4 binary
 * with exact ASCII byte offsets in the xref table.
 */
export function assemblePdfDocument(
  pageStreams: string[][],
  pageWidth = PDF_PAGE_WIDTH,
  pageHeight = PDF_PAGE_HEIGHT
): Uint8Array {
  const objects: string[] = [];
  const pageObjNums: number[] = [];

  objects.push("<< /Type /Catalog /Pages 2 0 R >>"); // obj 1
  objects.push(""); // obj 2 placeholder (Pages)
  objects.push(
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"
  ); // obj 3 (F1)
  objects.push(
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"
  ); // obj 4 (F2)

  for (const ops of pageStreams) {
    const streamContent = ops.join("\n") + "\n";
    const pageObjNum = objects.length + 1;
    const contentObjNum = pageObjNum + 1;
    pageObjNums.push(pageObjNum);

    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth.toFixed(2)} ${pageHeight.toFixed(2)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjNum} 0 R >>`
    );
    objects.push(
      `<< /Length ${streamContent.length} >>\nstream\n${streamContent}endstream`
    );
  }

  objects[1] = `<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(" ")}] /Count ${pageObjNums.length} >>`;

  let pdf = "%PDF-1.4\n%\x25BuildCore\n";
  const offsets: number[] = [0];

  for (let i = 0; i < objects.length; i++) {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }

  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) {
    bytes[i] = pdf.charCodeAt(i) & 0xff;
  }
  return bytes;
}

export function triggerPdfBlobDownload(
  bytes: Uint8Array,
  fileName: string
): void {
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
