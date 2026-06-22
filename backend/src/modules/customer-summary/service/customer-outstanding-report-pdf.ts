type CustomerOutstandingReportSummary = {
  totalCustomers: number;
  totalBilling: number;
  totalReceived: number;
  totalOutstanding: number;
};

type CustomerOutstandingReportRow = {
  index: number;
  customerName: string;
  customerMobile: string;
  district: string;
  totalBilling: number;
  totalReceived: number;
  totalOutstanding: number;
  lastSaleDate: string;
  status: "DUE" | "PAID";
};

type CustomerOutstandingReportPdfInput = {
  generatedAtLabel: string;
  paymentStatusLabel: string;
  dateRangeLabel: string;
  rows: CustomerOutstandingReportRow[];
  summary: CustomerOutstandingReportSummary;
};

const PAGE_WIDTH = 842;
const PAGE_HEIGHT = 595;
const MARGIN_X = 28;
const TOP_MARGIN = 24;
const TABLE_HEADER_HEIGHT = 34;
const ROW_HEIGHT = 34;
const TOTAL_ROW_HEIGHT = 36;
const COL_WIDTHS = [30, 130, 90, 86, 90, 90, 98, 88, 56];

const COLORS = {
  navy: "0.04 0.13 0.29",
  orange: "0.95 0.35 0.09",
  slate: "0.24 0.29 0.40",
  border: "0.86 0.90 0.95",
  green: "0.02 0.66 0.30",
  red: "0.82 0.14 0.07",
  softBlue: "0.94 0.97 1.00",
  softGreen: "0.94 0.99 0.96",
  softRed: "1.00 0.96 0.95",
  white: "1 1 1",
  lightText: "0.38 0.43 0.52"
} as const;

const esc = (text: string) => text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
const formatMoney = (value: number) => `Rs ${new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)}`;

function estimateTextWidth(text: string, size: number, bold = false) {
  return text.length * size * (bold ? 0.56 : 0.52);
}

function truncate(text: string, maxWidth: number, size: number, bold = false) {
  if (estimateTextWidth(text, size, bold) <= maxWidth) return text;
  let result = text;
  while (result.length > 1 && estimateTextWidth(`${result}...`, size, bold) > maxWidth) result = result.slice(0, -1);
  return `${result}...`;
}

function paginateRows(rows: CustomerOutstandingReportRow[]) {
  const firstCapacity = 6;
  const otherCapacity = 12;
  const pages: CustomerOutstandingReportRow[][] = [];
  let remaining = [...rows];
  let capacity = firstCapacity;

  while (remaining.length > capacity) {
    pages.push(remaining.splice(0, capacity));
    capacity = otherCapacity;
  }

  const reserveForTotal = 1;
  if (remaining.length > capacity - reserveForTotal) {
    pages.push(remaining.splice(0, Math.max(1, capacity - reserveForTotal)));
    capacity = otherCapacity;
    while (remaining.length > capacity - reserveForTotal) pages.push(remaining.splice(0, capacity));
  }

  pages.push(remaining);
  return pages;
}

function pushText(lines: string[], text: string, x: number, y: number, opts?: { size?: number; bold?: boolean; color?: string; align?: "left" | "right" | "center" }) {
  const size = opts?.size ?? 10;
  const bold = opts?.bold ?? false;
  const color = opts?.color ?? COLORS.navy;
  const align = opts?.align ?? "left";
  let drawX = x;
  const width = estimateTextWidth(text, size, bold);
  if (align === "right") drawX -= width;
  if (align === "center") drawX -= width / 2;
  lines.push(`BT /${bold ? "F2" : "F1"} ${size} Tf ${color} rg 1 0 0 1 ${drawX.toFixed(2)} ${y.toFixed(2)} Tm (${esc(text)}) Tj ET`);
}

function pushRect(lines: string[], x: number, y: number, width: number, height: number, opts?: { fill?: string; stroke?: string; lineWidth?: number }) {
  const lineWidth = opts?.lineWidth ?? 1;
  if (opts?.fill) lines.push(`${opts.fill} rg`);
  if (opts?.stroke) lines.push(`${opts.stroke} RG ${lineWidth} w`);
  lines.push(`${x.toFixed(2)} ${y.toFixed(2)} ${width.toFixed(2)} ${height.toFixed(2)} re ${opts?.fill && opts?.stroke ? "B" : opts?.fill ? "f" : "S"}`);
}

function pushCircle(lines: string[], cx: number, cy: number, r: number, fill: string) {
  const c = 0.5522847498;
  const ox = r * c;
  const oy = r * c;
  lines.push(`${fill} rg`);
  lines.push(
    `${cx.toFixed(2)} ${(cy + r).toFixed(2)} m ` +
      `${(cx + ox).toFixed(2)} ${(cy + r).toFixed(2)} ${(cx + r).toFixed(2)} ${(cy + oy).toFixed(2)} ${(cx + r).toFixed(2)} ${cy.toFixed(2)} c ` +
      `${(cx + r).toFixed(2)} ${(cy - oy).toFixed(2)} ${(cx + ox).toFixed(2)} ${(cy - r).toFixed(2)} ${cx.toFixed(2)} ${(cy - r).toFixed(2)} c ` +
      `${(cx - ox).toFixed(2)} ${(cy - r).toFixed(2)} ${(cx - r).toFixed(2)} ${(cy - oy).toFixed(2)} ${(cx - r).toFixed(2)} ${cy.toFixed(2)} c ` +
      `${(cx - r).toFixed(2)} ${(cy + oy).toFixed(2)} ${(cx - ox).toFixed(2)} ${(cy + r).toFixed(2)} ${cx.toFixed(2)} ${(cy + r).toFixed(2)} c f`
  );
}

function buildHeader(lines: string[], input: CustomerOutstandingReportPdfInput) {
  pushRect(lines, MARGIN_X + 2, PAGE_HEIGHT - 36, 10, 10, { fill: COLORS.orange });
  pushRect(lines, MARGIN_X + 14, PAGE_HEIGHT - 36, 10, 10, { fill: COLORS.orange });
  pushRect(lines, MARGIN_X - 4, PAGE_HEIGHT - 48, 10, 10, { fill: COLORS.orange });
  pushRect(lines, MARGIN_X + 8, PAGE_HEIGHT - 48, 10, 10, { fill: COLORS.orange });
  pushText(lines, "Brick", MARGIN_X + 28, PAGE_HEIGHT - 41, { size: 19, bold: true, color: COLORS.navy });
  pushText(lines, "Ops", MARGIN_X + 83, PAGE_HEIGHT - 41, { size: 19, bold: true, color: COLORS.orange });
  pushText(lines, "Customer Outstanding Report", MARGIN_X, PAGE_HEIGHT - 88, { size: 26, bold: true, color: COLORS.navy });

  pushText(lines, "Generated on:", PAGE_WIDTH - 248, PAGE_HEIGHT - 32, { size: 10, bold: true, color: COLORS.slate });
  pushText(lines, input.generatedAtLabel, PAGE_WIDTH - MARGIN_X, PAGE_HEIGHT - 32, { size: 10, color: COLORS.navy, align: "right" });
  pushText(lines, "Payment Status:", PAGE_WIDTH - 248, PAGE_HEIGHT - 58, { size: 10, bold: true, color: COLORS.slate });
  pushText(lines, input.paymentStatusLabel, PAGE_WIDTH - MARGIN_X, PAGE_HEIGHT - 58, { size: 10, color: COLORS.navy, align: "right" });
  pushText(lines, "Date Range:", PAGE_WIDTH - 248, PAGE_HEIGHT - 84, { size: 10, bold: true, color: COLORS.slate });
  pushText(lines, input.dateRangeLabel, PAGE_WIDTH - MARGIN_X, PAGE_HEIGHT - 84, { size: 10, color: COLORS.navy, align: "right" });
  lines.push(`${COLORS.orange} RG 1 w ${MARGIN_X} ${PAGE_HEIGHT - 106} m ${PAGE_WIDTH - MARGIN_X} ${PAGE_HEIGHT - 106} l S`);

  const cardY = PAGE_HEIGHT - 206;
  const cardWidth = 182;
  const cardGap = 18;
  const cardX = [MARGIN_X, MARGIN_X + cardWidth + cardGap, MARGIN_X + (cardWidth + cardGap) * 2, MARGIN_X + (cardWidth + cardGap) * 3];
  const cards = [
    { label: "Customers", value: String(input.summary.totalCustomers), note: "Filtered customers", fill: COLORS.softBlue, accent: COLORS.navy, icon: "#" },
    { label: "Total Billing", value: formatMoney(input.summary.totalBilling), note: "Filtered billed amount", fill: COLORS.softGreen, accent: COLORS.green, icon: "Rs" },
    { label: "Total Received", value: formatMoney(input.summary.totalReceived), note: "Filtered collected amount", fill: COLORS.softGreen, accent: COLORS.green, icon: "In" },
    { label: "Total Outstanding", value: formatMoney(input.summary.totalOutstanding), note: "Filtered outstanding amount", fill: COLORS.softRed, accent: COLORS.red, icon: "Rs" }
  ];

  cards.forEach((card, index) => {
    pushRect(lines, cardX[index], cardY, cardWidth, 82, { fill: COLORS.white, stroke: COLORS.border });
    pushCircle(lines, cardX[index] + 28, cardY + 41, 18, card.fill);
    pushText(lines, card.icon, cardX[index] + 28, cardY + 34, { size: 10, bold: true, color: card.accent, align: "center" });
    pushText(lines, card.label, cardX[index] + 62, cardY + 52, { size: 9.5, bold: true, color: COLORS.navy });
    pushText(lines, card.value, cardX[index] + 62, cardY + 30, { size: index === 0 ? 20 : 18, bold: true, color: card.accent });
    pushText(lines, card.note, cardX[index] + 62, cardY + 12, { size: 8.5, color: COLORS.lightText });
  });
}

function buildTableHeader(lines: string[], yTop: number) {
  const headers = ["#", "Customer", "Mobile", "District", "Billing", "Received", "Outstanding", "Last Sale", "Status"];
  let x = MARGIN_X;
  for (let i = 0; i < headers.length; i += 1) {
    pushRect(lines, x, yTop - TABLE_HEADER_HEIGHT, COL_WIDTHS[i], TABLE_HEADER_HEIGHT, { fill: COLORS.navy, stroke: COLORS.border });
    pushText(lines, headers[i], x + COL_WIDTHS[i] / 2, yTop - 22, { size: 9.5, bold: true, color: COLORS.white, align: "center" });
    x += COL_WIDTHS[i];
  }
}

function buildRow(lines: string[], row: CustomerOutstandingReportRow, yTop: number) {
  const values = [
    String(row.index),
    row.customerName,
    row.customerMobile,
    row.district,
    formatMoney(row.totalBilling),
    formatMoney(row.totalReceived),
    formatMoney(row.totalOutstanding),
    row.lastSaleDate,
    row.status
  ];

  let x = MARGIN_X;
  for (let i = 0; i < values.length; i += 1) {
    pushRect(lines, x, yTop - ROW_HEIGHT, COL_WIDTHS[i], ROW_HEIGHT, { fill: COLORS.white, stroke: COLORS.border });
    if (i === 8) {
      const due = row.status === "DUE";
      pushRect(lines, x + 10, yTop - 25, COL_WIDTHS[i] - 20, 18, { fill: due ? COLORS.softRed : COLORS.softGreen, stroke: due ? COLORS.softRed : COLORS.softGreen });
      pushText(lines, row.status, x + COL_WIDTHS[i] / 2, yTop - 20, { size: 9, bold: true, color: due ? COLORS.red : COLORS.green, align: "center" });
    } else {
      const numeric = i >= 4 && i <= 6;
      const textColor = i === 5 ? COLORS.green : i === 6 ? COLORS.red : COLORS.navy;
      const align = numeric ? "right" : i === 0 ? "center" : "left";
      const text = numeric ? values[i] : truncate(values[i], COL_WIDTHS[i] - 10, 9);
      pushText(lines, text, numeric ? x + COL_WIDTHS[i] - 6 : align === "center" ? x + COL_WIDTHS[i] / 2 : x + 6, yTop - 22, {
        size: 9,
        color: textColor,
        align: align as "left" | "right" | "center"
      });
    }
    x += COL_WIDTHS[i];
  }
}

function buildTotalsRow(lines: string[], yTop: number, summary: CustomerOutstandingReportSummary) {
  const values = ["", "Total", "", "", formatMoney(summary.totalBilling), formatMoney(summary.totalReceived), formatMoney(summary.totalOutstanding), "", ""];
  let x = MARGIN_X;
  for (let i = 0; i < values.length; i += 1) {
    pushRect(lines, x, yTop - TOTAL_ROW_HEIGHT, COL_WIDTHS[i], TOTAL_ROW_HEIGHT, { fill: COLORS.softBlue, stroke: COLORS.border });
    if (values[i]) {
      pushText(lines, values[i], i >= 4 && i <= 6 ? x + COL_WIDTHS[i] - 6 : i === 1 ? x + COL_WIDTHS[i] / 2 : x + 6, yTop - 24, {
        size: 10,
        bold: true,
        color: i === 5 ? COLORS.green : i === 6 ? COLORS.red : COLORS.navy,
        align: i >= 4 && i <= 6 ? "right" : i === 1 ? "center" : "left"
      });
    }
    x += COL_WIDTHS[i];
  }
}

function buildFooter(lines: string[], pageIndex: number, pageCount: number) {
  const y = 18;
  lines.push(`${COLORS.border} RG 1 w ${MARGIN_X} 48 m ${PAGE_WIDTH - MARGIN_X} 48 l S`);
  pushText(lines, "Generated by", MARGIN_X + 52, y + 10, { size: 9, color: COLORS.slate });
  pushText(lines, "BrickOps", MARGIN_X + 104, y + 10, { size: 9, bold: true, color: COLORS.orange });
  pushText(lines, "This is a system generated report.", MARGIN_X + 52, y - 2, { size: 8.5, color: COLORS.lightText });
  pushText(lines, "Cancelled or void sales are excluded from this report.", PAGE_WIDTH / 2, y + 2, { size: 8.5, color: COLORS.slate, align: "center" });
  pushText(lines, `Page ${pageIndex} of ${pageCount}`, PAGE_WIDTH - MARGIN_X, y + 2, { size: 10, bold: true, color: COLORS.navy, align: "right" });
}

export function buildCustomerOutstandingReportPdf(input: CustomerOutstandingReportPdfInput) {
  const rowPages = paginateRows(input.rows);
  const pageStreams = rowPages.map((pageRows, pageIndex) => {
    const lines: string[] = [];
    if (pageIndex === 0) buildHeader(lines, input);
    const tableTop = pageIndex === 0 ? PAGE_HEIGHT - 230 : PAGE_HEIGHT - TOP_MARGIN;
    buildTableHeader(lines, tableTop);
    let currentY = tableTop - TABLE_HEADER_HEIGHT;
    pageRows.forEach((row) => {
      buildRow(lines, row, currentY);
      currentY -= ROW_HEIGHT;
    });
    if (pageIndex === rowPages.length - 1) buildTotalsRow(lines, currentY, input.summary);
    buildFooter(lines, pageIndex + 1, rowPages.length);
    return lines.join("\n");
  });

  const objects: string[] = [];
  const add = (body: string) => {
    objects.push(body);
    return objects.length;
  };
  const fontRegular = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  const fontBold = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");
  const contentIds = pageStreams.map((content) => add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));
  const pagesParentId = 3 + contentIds.length * 2;
  const pageIds = contentIds.map((contentId) => add(`<< /Type /Page /Parent ${pagesParentId} 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 ${fontRegular} 0 R /F2 ${fontBold} 0 R >> >> /Contents ${contentId} 0 R >>`));
  const pagesId = add(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`);
  const catalogId = add(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);

  let pdf = "%PDF-1.4\n";
  const xref: number[] = [0];
  for (let i = 0; i < objects.length; i += 1) {
    xref.push(Buffer.byteLength(pdf, "utf8"));
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefPos = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < xref.length; i += 1) pdf += `${String(xref[i]).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer << /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
  return Buffer.from(pdf, "utf8");
}
