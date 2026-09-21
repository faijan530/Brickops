import { cleanType1PdfText, escapeType1PdfLiteral } from "../../../shared/pdf/type1-text";
import type { CustomerStatementExport, CustomerStatementExportTransaction } from "./customer-statement.service";

type FontKey = "F1" | "F2";

type PdfPage = {
  commands: string[];
  y: number;
};

type TableRow = {
  date?: string;
  type?: string;
  reference?: string;
  details: string;
  quantity?: string;
  rate?: string;
  amount?: string;
  balance?: string;
  bold?: boolean;
  fill?: string;
};

const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;
const MARGIN_X = 36;
const CONTENT_WIDTH = 523;
const FOOTER_RESERVE = 58;
const TABLE_HEADER_HEIGHT = 22;
const TABLE_ROW_HEIGHT = 20;
const COLS = [
  { key: "date", label: "Date", width: 50 },
  { key: "type", label: "Type", width: 44 },
  { key: "reference", label: "Reference", width: 78 },
  { key: "details", label: "Details", width: 100 },
  { key: "quantity", label: "Qty", width: 44 },
  { key: "rate", label: "Rate", width: 55 },
  { key: "amount", label: "Amount", width: 70 },
  { key: "balance", label: "Balance", width: 82 }
] as const;

const COLORS = {
  navy: "0.04 0.13 0.29",
  slate: "0.28 0.34 0.43",
  muted: "0.43 0.48 0.57",
  border: "0.84 0.88 0.93",
  softBlue: "0.94 0.97 1.00",
  softGreen: "0.93 0.98 0.96",
  softRed: "1.00 0.95 0.95",
  softGray: "0.97 0.98 0.99",
  white: "1 1 1",
  green: "0.02 0.48 0.30",
  red: "0.78 0.12 0.14"
} as const;

const cleanText = (value: string) => cleanType1PdfText(value);
const esc = (value: string) => escapeType1PdfLiteral(value);

const approximateWidth = (value: string, size: number, bold = false) => {
  const text = cleanText(value);
  let totalEm = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "." || ch === "," || ch === ":" || ch === ";" || ch === "!" || ch === "'" || ch === "|" || ch === "i" || ch === "l") {
      totalEm += 0.28;
    } else if (ch === " " || ch === "1" || ch === "t" || ch === "j" || ch === "(" || ch === ")") {
      totalEm += 0.35;
    } else if (ch === "-" || ch === "f" || ch === "r") {
      totalEm += 0.40;
    } else if (ch === "M" || ch === "W" || ch === "m" || ch === "w") {
      totalEm += 0.82;
    } else if (ch >= "A" && ch <= "Z") {
      totalEm += 0.68;
    } else {
      totalEm += 0.55;
    }
  }
  return totalEm * size * (bold ? 1.08 : 1.0);
};

const truncate = (value: string, maxWidth: number, size: number, bold = false) => {
  const normalized = cleanText(value);
  if (approximateWidth(normalized, size, bold) <= maxWidth) return normalized;
  let result = normalized;
  while (result.length > 1 && approximateWidth(`${result}...`, size, bold) > maxWidth) result = result.slice(0, -1);
  return `${result}...`;
};

const wrapText = (value: string, maxChars: number) => {
  const normalized = cleanText(value);
  if (!normalized) return [];
  const words = normalized.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
      continue;
    }
    if (current) lines.push(current);
    if (word.length <= maxChars) {
      current = word;
      continue;
    }
    for (let i = 0; i < word.length; i += maxChars) {
      const chunk = word.slice(i, i + maxChars);
      if (chunk.length === maxChars) lines.push(chunk);
      else current = chunk;
    }
  }
  if (current) lines.push(current);
  return lines;
};

const formatMoney = (value: number) =>
  `Rs ${new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Math.abs(value || 0))}`;

const formatNumber = (value: number) =>
  new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(value || 0);

const formatBalance = (value: number) => {
  if (value > 0) return `${formatMoney(value)} Dr`;
  if (value < 0) return `${formatMoney(value)} Cr`;
  return "Rs 0.00";
};

const formatDate = (value?: string | null) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(date);
};

const formatDateTime = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata"
  }).format(date);
};

export function buildCustomerStatementPdf(input: CustomerStatementExport): Buffer {
  const pages: PdfPage[] = [];
  let page!: PdfPage;

  const newPage = () => {
    page = { commands: [], y: 806 };
    pages.push(page);
    return page;
  };

  newPage();

  const cmd = (value: string) => page.commands.push(value);
  const textAt = (value: string, x: number, y: number, size = 9, font: FontKey = "F1", color: string = COLORS.navy) => {
    cmd(`BT /${font} ${size} Tf ${color} rg 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${esc(value)}) Tj ET`);
  };
  const textRight = (value: string, right: number, y: number, size = 9, font: FontKey = "F1", color: string = COLORS.navy) => {
    textAt(value, Math.max(MARGIN_X, right - approximateWidth(value, size, font === "F2")), y, size, font, color);
  };
  const textCenter = (value: string, center: number, y: number, size = 9, font: FontKey = "F1", color: string = COLORS.navy) => {
    textAt(value, center - approximateWidth(value, size, font === "F2") / 2, y, size, font, color);
  };
  const line = (y: number, x1 = MARGIN_X, x2 = PAGE_WIDTH - MARGIN_X, color: string = COLORS.border, width = 0.6) => {
    cmd(`${color} RG ${width} w ${x1} ${y} m ${x2} ${y} l S`);
  };
  const rect = (x: number, y: number, width: number, height: number, fill?: string, stroke: string = COLORS.border) => {
    if (fill) cmd(`${fill} rg ${x} ${y} ${width} ${height} re f`);
    cmd(`${stroke} RG 0.6 w ${x} ${y} ${width} ${height} re S`);
  };

  const periodLabel =
    !input.period.dateFrom && !input.period.dateTo
      ? "All transactions"
      : `${input.period.dateFrom ? formatDate(input.period.dateFrom) : "Beginning"} - ${input.period.dateTo ? formatDate(input.period.dateTo) : "Now"}`;

  const renderContinuationHeader = () => {
    textAt(input.business.name, MARGIN_X, 806, 11, "F2");
    textRight("CUSTOMER STATEMENT", PAGE_WIDTH - MARGIN_X, 806, 11, "F2");
    textAt(input.customer.name, MARGIN_X, 787, 8.5, "F2", COLORS.slate);
    textRight(periodLabel, PAGE_WIDTH - MARGIN_X, 787, 8.5, "F1", COLORS.slate);
    line(776);
    page.y = 760;
  };

  const renderFirstPageHeader = () => {
    textAt(input.business.name, MARGIN_X, 806, 17, "F2");
    textRight("CUSTOMER STATEMENT", PAGE_WIDTH - MARGIN_X, 806, 15, "F2");

    let businessY = 786;
    const businessAddress = wrapText(input.business.address ?? "", 64).slice(0, 2);
    for (const part of businessAddress) {
      textAt(part, MARGIN_X, businessY, 8.2, "F1", COLORS.slate);
      businessY -= 11;
    }
    const businessContact = [
      input.business.mobile ? `Mobile: ${input.business.mobile}` : null,
      input.business.gstin ? `GSTIN: ${input.business.gstin}` : null
    ].filter(Boolean).join("  |  ");
    if (businessContact) textAt(businessContact, MARGIN_X, businessY, 8.2, "F1", COLORS.slate);

    textRight(`Period: ${periodLabel}`, PAGE_WIDTH - MARGIN_X, 782, 8.5, "F2", COLORS.slate);
    textRight(`Generated: ${formatDateTime(input.period.generatedAt)}`, PAGE_WIDTH - MARGIN_X, 767, 8.2, "F1", COLORS.slate);
    line(742, MARGIN_X, PAGE_WIDTH - MARGIN_X, COLORS.navy, 0.9);

    const boxTop = 724;
    const boxHeight = 102;
    const gap = 12;
    const leftWidth = 250;
    const rightX = MARGIN_X + leftWidth + gap;
    const rightWidth = CONTENT_WIDTH - leftWidth - gap;

    rect(MARGIN_X, boxTop - boxHeight, leftWidth, boxHeight, COLORS.softBlue);
    textAt("Customer Details", MARGIN_X + 12, boxTop - 19, 9, "F2");
    textAt(input.customer.name, MARGIN_X + 12, boxTop - 38, 10.5, "F2");
    let customerY = boxTop - 54;
    if (input.customer.mobile) {
      textAt(`Mobile: ${input.customer.mobile}`, MARGIN_X + 12, customerY, 8);
      customerY -= 12;
    }
    if (input.customer.gstin) {
      textAt(`GSTIN: ${input.customer.gstin}`, MARGIN_X + 12, customerY, 8);
      customerY -= 12;
    }
    for (const part of wrapText(input.customer.address ?? "", 48).slice(0, 2)) {
      textAt(part, MARGIN_X + 12, customerY, 7.8, "F1", COLORS.slate);
      customerY -= 11;
    }

    rect(rightX, boxTop - boxHeight, rightWidth, boxHeight, COLORS.softGreen);
    textAt("Material Supplied (This Period)", rightX + 12, boxTop - 19, 9, "F2", COLORS.green);
    const visibleMaterials = input.materialSummary.slice(0, 3);
    let materialY = boxTop - 40;
    for (const item of visibleMaterials) {
      const label = item.code ? `${item.name} (${item.code})` : item.name;
      textAt(truncate(label, 145, 7.8), rightX + 12, materialY, 7.8);
      textRight(`${formatNumber(item.quantity)} ${item.unit}`, rightX + rightWidth - 12, materialY, 7.8, "F2");
      materialY -= 14;
    }
    if (!visibleMaterials.length) {
      textAt("No itemized material in this period", rightX + 12, materialY, 7.8, "F1", COLORS.muted);
    } else {
      const units = Array.from(new Set(input.materialSummary.map((item) => item.unit)));
      if (units.length === 1) {
        const totalQuantity = input.materialSummary.reduce((sum, item) => sum + item.quantity, 0);
        line(materialY + 5, rightX + 12, rightX + rightWidth - 12, COLORS.border, 0.45);
        textAt("Total Quantity", rightX + 12, materialY - 7, 7.5, "F2", COLORS.green);
        textRight(`${formatNumber(totalQuantity)} ${units[0]}`, rightX + rightWidth - 12, materialY - 7, 7.5, "F2", COLORS.green);
        materialY -= 19;
      }
      if (input.materialSummary.length > visibleMaterials.length) {
        textAt(`+${input.materialSummary.length - visibleMaterials.length} more material type(s)`, rightX + 12, materialY, 7, "F1", COLORS.muted);
      }
    }

    const cardsTop = 606;
    const cardHeight = 54;
    const cardGap = 8;
    const cardWidth = (CONTENT_WIDTH - cardGap * 3) / 4;
    const advance = Math.max(0, input.summary.availableAdvance);
    const cards = [
      { label: "Opening Balance", value: formatBalance(input.summary.openingBalance), fill: COLORS.softGray, color: COLORS.navy },
      { label: "Total Billing (Sales)", value: formatMoney(input.summary.totalBilling), fill: COLORS.softBlue, color: COLORS.navy },
      { label: "Payments Received", value: formatMoney(input.summary.paymentsReceived), fill: COLORS.softGreen, color: COLORS.green },
      { label: "Current Outstanding", value: formatMoney(Math.max(0, input.summary.currentOutstanding)), fill: input.summary.currentOutstanding > 0 ? COLORS.softRed : COLORS.softGreen, color: input.summary.currentOutstanding > 0 ? COLORS.red : COLORS.green }
    ];

    cards.forEach((card, index) => {
      const x = MARGIN_X + index * (cardWidth + cardGap);
      rect(x, cardsTop - cardHeight, cardWidth, cardHeight, card.fill);
      textAt(card.label, x + 9, cardsTop - 18, 7.2, "F1", COLORS.slate);
      const cardVal = cleanText(String(card.value));
      const maxCardW = cardWidth - 16;
      let cardValSize = 10.5;
      const estCardW = approximateWidth(cardVal, cardValSize, true);
      if (estCardW > maxCardW && cardVal.length > 0) {
        cardValSize = Math.max(7.2, cardValSize * (maxCardW / estCardW));
      }
      textAt(cardVal, x + 8, cardsTop - 39, cardValSize, "F2", card.color);
    });

    textAt("Transaction Details", MARGIN_X, 530, 11, "F2");
    page.y = 516;
  };

  const renderTableHeader = () => {
    let x = MARGIN_X;
    rect(MARGIN_X, page.y - TABLE_HEADER_HEIGHT, CONTENT_WIDTH, TABLE_HEADER_HEIGHT, COLORS.navy, COLORS.navy);
    for (const col of COLS) {
      textCenter(col.label, x + col.width / 2, page.y - 15, 6.8, "F2", COLORS.white);
      x += col.width;
    }
    page.y -= TABLE_HEADER_HEIGHT;
  };

  const ensureTableSpace = (height = TABLE_ROW_HEIGHT) => {
    if (page.y - height >= FOOTER_RESERVE) return false;
    newPage();
    renderContinuationHeader();
    renderTableHeader();
    return true;
  };

  const drawTableRow = (row: TableRow) => {
    ensureTableSpace(TABLE_ROW_HEIGHT);
    const top = page.y;
    if (row.fill) rect(MARGIN_X, top - TABLE_ROW_HEIGHT, CONTENT_WIDTH, TABLE_ROW_HEIGHT, row.fill);
    else rect(MARGIN_X, top - TABLE_ROW_HEIGHT, CONTENT_WIDTH, TABLE_ROW_HEIGHT, COLORS.white);
    let x = MARGIN_X;
    for (const col of COLS) {
      const raw = row[col.key] ?? "";
      const font: FontKey = row.bold ? "F2" : "F1";
      const baseSize = row.bold ? 6.7 : 6.5;
      const numeric = col.key === "quantity" || col.key === "rate" || col.key === "amount" || col.key === "balance";

      let colSize = baseSize;
      let display: string;
      const maxW = col.width - 6;

      if (numeric) {
        // Financial values and quantities must NEVER be truncated with ellipsis (...)
        display = cleanText(String(raw));
        const estWidth = approximateWidth(display, colSize, row.bold);
        if (estWidth > maxW && display.length > 0) {
          const scale = maxW / estWidth;
          colSize = Math.max(5.0, baseSize * scale);
        }
      } else if (col.key === "reference" || col.key === "type") {
        display = cleanText(String(raw));
        const estWidth = approximateWidth(display, colSize, row.bold);
        if (estWidth > maxW && display.length > 0) {
          const scale = maxW / estWidth;
          if (baseSize * scale >= 5.0) {
            colSize = baseSize * scale;
          } else {
            colSize = 5.0;
            display = truncate(display, maxW, 5.0, row.bold);
          }
        }
      } else {
        display = truncate(String(raw), maxW, baseSize, row.bold);
      }

      if (display) {
        if (numeric) textRight(display, x + col.width - 3, top - 13, colSize, font, col.key === "balance" ? COLORS.navy : COLORS.slate);
        else textAt(display, x + 3, top - 13, colSize, font, row.bold ? COLORS.navy : COLORS.slate);
      }
      if (x > MARGIN_X) cmd(`${COLORS.border} RG 0.35 w ${x} ${top - TABLE_ROW_HEIGHT} m ${x} ${top} l S`);
      x += col.width;
    }
    page.y -= TABLE_ROW_HEIGHT;
  };

  const saleRows = (tx: CustomerStatementExportTransaction): TableRow[] => {
    if (!tx.sale) {
      return [{
        date: formatDate(tx.date),
        type: "SALE",
        reference: tx.reference,
        details: tx.note || "Recorded sale",
        amount: formatMoney(tx.debit),
        balance: formatBalance(tx.balanceAfter),
        bold: true,
        fill: COLORS.softBlue
      }];
    }

    const rows: TableRow[] = [];
    const statusSuffix = tx.sale.salesStatus === "CANCELLED" ? " (VOID)" : "";
    if (tx.sale.items.length) {
      tx.sale.items.forEach((item, index) => {
        rows.push({
          date: index === 0 ? formatDate(tx.date) : "",
          type: index === 0 ? "SALE" : "",
          reference: index === 0 ? `${tx.reference}${statusSuffix}` : "",
          details: item.code ? `${item.name} (${item.code})` : item.name,
          quantity: `${formatNumber(item.quantity)} ${item.unit}`,
          rate: formatMoney(item.rate),
          amount: formatMoney(item.amount)
        });
      });
    } else {
      rows.push({
        date: formatDate(tx.date),
        type: "SALE",
        reference: `${tx.reference}${statusSuffix}`,
        details: "Recorded sale",
        amount: formatMoney(tx.sale.subtotalAmount)
      });
    }
    if (tx.sale.transportCharge > 0) rows.push({ details: "Transportation", amount: formatMoney(tx.sale.transportCharge) });
    if (tx.sale.gstAmount > 0) rows.push({ details: "GST", amount: formatMoney(tx.sale.gstAmount) });
    rows.push({
      details: "Invoice Total",
      amount: formatMoney(tx.sale.totalAmount),
      balance: formatBalance(tx.balanceAfter),
      bold: true,
      fill: COLORS.softBlue
    });
    return rows;
  };

  const transactionRows = (tx: CustomerStatementExportTransaction): TableRow[] => {
    if (tx.type === "SALE") return saleRows(tx);
    if (tx.type === "PAYMENT") {
      const reversed = tx.paymentStatus === "REVERSED";
      const method = tx.paymentMethod
        ? `${tx.paymentMethod.replace(/_/g, " ")} Payment`
        : tx.note || "Payment received";
      return [{
        date: formatDate(tx.date),
        type: reversed ? "PAYMENT REV" : "PAYMENT",
        reference: `${tx.reference}${reversed ? " (REVERSED)" : ""}`,
        details: reversed ? `${method} - reversed` : method,
        amount: `${formatMoney(tx.credit)} Cr`,
        balance: formatBalance(tx.balanceAfter),
        fill: reversed ? COLORS.softRed : COLORS.softGreen
      }];
    }
    const debit = tx.debit > 0;
    const typeLabel =
      tx.type === "OPENING_BALANCE"
        ? "OPENING"
        : tx.type === "ADVANCE_APPLIED"
          ? "ADVANCE"
          : tx.type === "ADVANCE_REVERSAL"
            ? "ADV REV"
            : "ADJUST";
    const defaultDetail =
      tx.type === "OPENING_BALANCE"
        ? "Opening balance"
        : tx.type === "ADVANCE_APPLIED"
          ? "Customer advance applied"
          : tx.type === "ADVANCE_REVERSAL"
            ? "Customer advance reversal"
            : debit
              ? "Debit adjustment"
              : "Credit adjustment";
    return [{
      date: formatDate(tx.date),
      type: typeLabel,
      reference: tx.reference,
      details: tx.note || defaultDetail,
      amount: `${formatMoney(debit ? tx.debit : tx.credit)} ${debit ? "Dr" : "Cr"}`,
      balance: formatBalance(tx.balanceAfter),
      fill: COLORS.softGray
    }];
  };

  renderFirstPageHeader();
  renderTableHeader();

  for (const tx of input.transactions) {
    const rows = transactionRows(tx);
    for (let i = 0; i < rows.length; i += 1) {
      const moved = ensureTableSpace(TABLE_ROW_HEIGHT);
      const row = { ...rows[i] };
      if (moved && i > 0 && !row.reference) row.reference = `${tx.reference} cont.`;
      drawTableRow(row);
    }
  }

  const closingHeight = 156;
  if (page.y - closingHeight < FOOTER_RESERVE) {
    newPage();
    renderContinuationHeader();
  }
  page.y -= 12;
  const closingTop = page.y;
  const gap = 12;
  const leftWidth = 250;
  const rightX = MARGIN_X + leftWidth + gap;
  const rightWidth = CONTENT_WIDTH - leftWidth - gap;
  rect(MARGIN_X, closingTop - 126, leftWidth, 126, COLORS.softBlue);
  rect(rightX, closingTop - 126, rightWidth, 126, COLORS.softGray);

  textAt("Closing Summary", MARGIN_X + 12, closingTop - 20, 10, "F2");
  const closingLines: Array<[string, string]> = [
    ["Opening Balance", formatBalance(input.summary.openingBalance)],
    ["Total Billing (Sales)", formatMoney(input.summary.totalBilling)],
    ["Payments Received", formatMoney(input.summary.paymentsReceived)],
    ["Period Closing", formatBalance(input.summary.closingBalance)]
  ];
  if (input.summary.availableAdvance > 0) {
    closingLines.push(["Customer Advance", formatMoney(input.summary.availableAdvance)]);
  }
  const ledgerAdjustment = input.summary.otherDebits - input.summary.otherCredits;
  if (Math.abs(ledgerAdjustment) > 0.004 && closingLines.length < 5) {
    closingLines.push([
      "Opening / Adjustments",
      `${formatMoney(ledgerAdjustment)} ${ledgerAdjustment > 0 ? "Dr" : "Cr"}`
    ]);
  }
  let closingY = closingTop - 42;
  for (const [label, value] of closingLines.slice(0, 5)) {
    textAt(label, MARGIN_X + 12, closingY, 7.7, "F1", COLORS.slate);
    textRight(value, MARGIN_X + leftWidth - 12, closingY, 7.7, "F2");
    closingY -= 15;
  }
  line(closingTop - 105, MARGIN_X + 12, MARGIN_X + leftWidth - 12, COLORS.border, 0.5);
  const currentOutstanding = Math.max(0, input.summary.currentOutstanding);
  const closingLabel = currentOutstanding > 0 ? "Current Outstanding" : input.summary.availableAdvance > 0 ? "Customer Advance" : "Account Position";
  const closingValue = currentOutstanding > 0
    ? formatMoney(currentOutstanding)
    : input.summary.availableAdvance > 0
      ? formatMoney(input.summary.availableAdvance)
      : formatBalance(input.summary.closingBalance);
  textAt(closingLabel, MARGIN_X + 12, closingTop - 119, 8.2, "F2", currentOutstanding > 0 ? COLORS.red : COLORS.green);
  textRight(closingValue, MARGIN_X + leftWidth - 12, closingTop - 119, 9.5, "F2", currentOutstanding > 0 ? COLORS.red : COLORS.green);

  textAt("Notes", rightX + 12, closingTop - 20, 10, "F2");
  const notes = [
    "All amounts are in Indian Rupees (Rs).",
    "This statement shows sales, payments and adjustments for the selected period.",
    input.business.mobile ? `For queries, please contact ${input.business.mobile}.` : "Please contact the business for any statement query."
  ];
  let noteY = closingTop - 42;
  notes.forEach((note, index) => {
    const wrapped = wrapText(`${index + 1}. ${note}`, 50).slice(0, 2);
    for (const part of wrapped) {
      textAt(part, rightX + 12, noteY, 7.4, "F1", COLORS.slate);
      noteY -= 11;
    }
    noteY -= 4;
  });
  textCenter("Thank you for your business.", rightX + rightWidth / 2, closingTop - 116, 8.2, "F2", COLORS.navy);
  page.y = closingTop - 138;

  const pageCount = pages.length;
  pages.forEach((entry, index) => {
    page = entry;
    line(43);
    textAt(`Customer Statement - ${input.customer.name}`, MARGIN_X, 29, 7.5, "F1", COLORS.slate);
    textRight(`Page ${index + 1} of ${pageCount}`, PAGE_WIDTH - MARGIN_X, 29, 7.5, "F2", COLORS.slate);
    textAt(input.business.name, MARGIN_X, 16, 7.2, "F2", COLORS.navy);
    textRight(`Generated ${formatDateTime(input.period.generatedAt)}`, PAGE_WIDTH - MARGIN_X, 16, 7.2, "F1", COLORS.muted);
  });

  const pageContents = pages.map((entry) => entry.commands.join("\n"));
  const regularFontId = 1;
  const boldFontId = 2;
  const firstContentId = 3;
  const pagesId = firstContentId + pageContents.length;
  const firstPageId = pagesId + 1;
  const catalogId = firstPageId + pageContents.length;
  const objects: string[] = [
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>"
  ];

  for (const content of pageContents) {
    objects.push(`<< /Length ${Buffer.byteLength(content, "utf8")} >>\nstream\n${content}\nendstream`);
  }
  const pageIds = Array.from({ length: pageContents.length }, (_, index) => firstPageId + index);
  objects.push(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageContents.length} >>`);
  pageContents.forEach((_, index) => {
    objects.push(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 ${regularFontId} 0 R /F2 ${boldFontId} 0 R >> >> /Contents ${firstContentId + index} 0 R >>`);
  });
  objects.push(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);

  let pdf = "%PDF-1.4\n";
  const xref: number[] = [0];
  for (let index = 0; index < objects.length; index += 1) {
    xref.push(Buffer.byteLength(pdf, "utf8"));
    pdf += `${index + 1} 0 obj\n${objects[index]}\nendobj\n`;
  }
  const xrefPos = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let index = 1; index < xref.length; index += 1) {
    pdf += `${String(xref[index]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  return Buffer.from(pdf, "utf8");
}
