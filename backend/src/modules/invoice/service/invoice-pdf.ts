type FontKey = "F1" | "F2";

type PdfPage = {
  commands: string[];
  y: number;
};

const cleanText = (value: string) => value
  .replace(/[\u0000-\u001f\u007f]/g, " ")
  .replace(/[\u2013\u2014]/g, "-")
  .replace(/\s+/g, " ")
  .trim();
const esc = (text: string) => cleanText(text).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

function wrapText(value: string, maxChars: number) {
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
    for (let index = 0; index < word.length; index += maxChars) {
      const chunk = word.slice(index, index + maxChars);
      if (chunk.length === maxChars) lines.push(chunk);
      else current = chunk;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function buildInvoicePdf(input: {
  companyName: string;
  sellerLegalName?: string | null;
  sellerGstin?: string | null;
  sellerAddress?: string | null;
  sellerState?: string | null;
  sellerStateCode?: string | null;
  sellerPostalCode?: string | null;
  sellerPhone?: string | null;
  sellerEmail?: string | null;
  invoiceNumber: string;
  documentType?: string | null;
  documentStatus?: string | null;
  customerName: string;
  customerGstin?: string | null;
  customerAddress?: string | null;
  customerMobile?: string | null;
  customerEmail?: string | null;
  customerState?: string | null;
  customerPostalCode?: string | null;
  buyerStateCode?: string | null;
  placeOfSupplyStateCode?: string | null;
  salesDate: string;
  items: Array<{
    name: string;
    hsnCode?: string | null;
    quantity: string;
    rate: string;
    taxableValue?: string | null;
    gstRate?: string | null;
    cgstAmount?: string | null;
    sgstAmount?: string | null;
    igstAmount?: string | null;
    amount: string;
  }>;
  itemsTotal: string;
  transportationCharge: string;
  taxableAmount: string;
  gstAmount: string;
  cgstAmount?: string | null;
  sgstAmount?: string | null;
  igstAmount?: string | null;
  grandTotal: string;
  amountInWords?: string | null;
  paid: string;
  due: string;
  pricingTaxMode?: string | null;
  transportationNotes?: string | null;
  invoiceTerms?: string | null;
}) {
  const pages: PdfPage[] = [];
  const newPage = () => {
    const entry: PdfPage = { commands: [], y: 806 };
    pages.push(entry);
    return entry;
  };
  let page = newPage();

  const cmd = (value: string) => page.commands.push(value);
  const textAt = (value: string, x: number, y: number, size = 9, font: FontKey = "F1") => {
    cmd(`BT /${font} ${size} Tf ${x} ${y} Td (${esc(value)}) Tj ET`);
  };
  const approxWidth = (value: string, size: number) => cleanText(value).length * size * 0.5;
  const textRight = (value: string, right: number, y: number, size = 9, font: FontKey = "F1") => {
    textAt(value, Math.max(36, right - approxWidth(value, size)), y, size, font);
  };
  const hline = (y: number, x1 = 36, x2 = 559, gray = 0.75, width = 0.6) => {
    cmd(`${gray} G ${width} w ${x1} ${y} m ${x2} ${y} l S 0 G`);
  };
  const rect = (x: number, y: number, width: number, height: number, fill = 0.96, stroke = 0.82) => {
    cmd(`${fill} g ${x} ${y} ${width} ${height} re f 0 g ${stroke} G 0.6 w ${x} ${y} ${width} ${height} re S 0 G`);
  };
  const rule = () => {
    hline(page.y);
    page.y -= 10;
  };
  const writeWrapped = (value: string, x: number, size: number, maxChars: number, lineHeight = size + 4, font: FontKey = "F1") => {
    const lines = wrapText(value, maxChars);
    for (const part of lines) {
      textAt(part, x, page.y, size, font);
      page.y -= lineHeight;
    }
  };

  const documentTitle = input.documentType === "TAX_INVOICE"
    ? "TAX INVOICE"
    : input.documentType === "BILL_OF_SUPPLY"
      ? "BILL OF SUPPLY"
      : input.documentType === "LEGACY_GST_INVOICE"
        ? "GST INVOICE"
        : "INVOICE";
  const isCancelled = input.documentStatus === "CANCELLED";
  const showTaxBreakdown = input.documentType === "TAX_INVOICE";
  const showHsn = showTaxBreakdown || input.documentType === "BILL_OF_SUPPLY";

  const renderContinuationHeader = () => {
    textAt(input.companyName, 36, 806, 10, "F2");
    textRight(`${documentTitle} ${input.invoiceNumber}${isCancelled ? " - VOID" : ""}`, 559, 806, 9, "F2");
    page.y = 786;
    hline(780);
    page.y = 768;
  };

  const ensureSpace = (height: number, continuation = true) => {
    if (page.y - height >= 48) return false;
    page = newPage();
    if (continuation) renderContinuationHeader();
    return true;
  };

  const sectionTitle = (title: string) => {
    ensureSpace(28);
    rect(36, page.y - 15, 523, 20, 0.96, 0.9);
    textAt(title, 44, page.y - 9, 9, "F2");
    page.y -= 28;
  };

  // Professional text-first header. P2A-E13 intentionally does not require a logo.
  textAt(input.companyName, 36, page.y, 18, "F2");
  textRight(documentTitle, 559, page.y, 15, "F2");
  page.y -= 22;
  if (input.sellerLegalName && cleanText(input.sellerLegalName) !== cleanText(input.companyName)) {
    textAt(`Legal Name: ${input.sellerLegalName}`, 36, page.y, 8);
    page.y -= 12;
  }
  for (const addressLine of wrapText(input.sellerAddress ?? "", 70).slice(0, 3)) {
    textAt(addressLine, 36, page.y, 8.5);
    page.y -= 12;
  }
  const sellerLocation = [input.sellerState, input.sellerPostalCode].filter(Boolean).join(" - ");
  if (sellerLocation && !cleanText(input.sellerAddress ?? "").includes(cleanText(sellerLocation))) {
    textAt(sellerLocation, 36, page.y, 8.5);
    page.y -= 12;
  }
  const sellerTax = [
    input.sellerGstin ? `GSTIN: ${input.sellerGstin}` : null,
    input.sellerStateCode ? `State Code: ${input.sellerStateCode}` : null
  ].filter(Boolean).join("  |  ");
  if (sellerTax) {
    textAt(sellerTax, 36, page.y, 8.5, "F2");
    page.y -= 12;
  }
  const sellerContact = [
    input.sellerPhone ? `Phone: ${input.sellerPhone}` : null,
    input.sellerEmail ? `Email: ${input.sellerEmail}` : null
  ].filter(Boolean).join("  |  ");
  if (sellerContact) {
    textAt(sellerContact, 36, page.y, 8);
    page.y -= 12;
  }

  textRight(`Invoice No: ${input.invoiceNumber}`, 559, 758, 9, "F2");
  textRight(`Date: ${input.salesDate.slice(0, 10)}`, 559, 744, 9);
  if (isCancelled) textRight("CANCELLED / VOID", 559, 730, 11, "F2");
  page.y = Math.min(page.y, 716);
  rule();

  // Customer and payment context.
  const boxTop = page.y;
  const boxHeight = 112;
  rect(36, boxTop - boxHeight, 326, boxHeight, 1, 0.82);
  rect(370, boxTop - boxHeight, 189, boxHeight, 1, 0.82);
  textAt("BILL TO", 46, boxTop - 17, 9, "F2");
  textAt(input.customerName, 46, boxTop - 34, 11, "F2");
  let billY = boxTop - 48;
  for (const addressLine of wrapText(input.customerAddress ?? "", 49).slice(0, 2)) {
    textAt(addressLine, 46, billY, 8);
    billY -= 11;
  }
  const customerLocation = [input.customerState, input.customerPostalCode].filter(Boolean).join(" - ");
  if (customerLocation && !cleanText(input.customerAddress ?? "").includes(cleanText(customerLocation))) {
    textAt(customerLocation, 46, billY, 8);
    billY -= 11;
  }
  if (input.customerMobile) {
    textAt(`Phone: ${input.customerMobile}`, 46, billY, 8);
    billY -= 11;
  }
  if (input.customerEmail) {
    textAt(`Email: ${input.customerEmail}`, 46, billY, 8);
    billY -= 11;
  }
  if (input.customerGstin) {
    textAt(`GSTIN: ${input.customerGstin}`, 46, billY, 8, "F2");
    billY -= 11;
  }
  if (input.buyerStateCode) textAt(`State Code: ${input.buyerStateCode}`, 46, billY, 8);

  textAt("PAYMENT STATUS", 380, boxTop - 17, 8, "F2");
  const paymentStatus = isCancelled
    ? "VOID"
    : Number(input.due || 0) <= 0
      ? "PAID"
      : Number(input.paid || 0) > 0
        ? "PARTIAL"
        : "DUE";
  textAt(paymentStatus, 380, boxTop - 37, 14, "F2");
  if (input.placeOfSupplyStateCode) textAt(`Place of Supply: ${input.placeOfSupplyStateCode}`, 380, boxTop - 56, 8);
  if (input.pricingTaxMode) {
    textAt(input.pricingTaxMode === "INCLUSIVE_OF_TAX" ? "Tax Inclusive" : "Tax Exclusive", 380, boxTop - 70, 8);
  }
  if (isCancelled) textAt("Historical document only", 380, boxTop - 86, 8, "F2");
  page.y = boxTop - boxHeight - 16;

  const renderTableHeader = () => {
    const y = page.y;
    rect(36, y - 20, 523, 22, 0.93, 0.78);
    if (showTaxBreakdown) {
      const headings: Array<[string, number]> = [
        ["Item", 42], ["HSN", 211], ["Qty", 257], ["Rate", 296], ["Taxable", 344],
        ["GST%", 401], ["CGST", 444], ["SGST", 486], ["IGST", 526]
      ];
      for (const [label, x] of headings) textAt(label, x, y - 13, 7, "F2");
    } else if (showHsn) {
      const headings: Array<[string, number]> = [["Item", 42], ["HSN", 282], ["Qty", 346], ["Rate", 397], ["Amount", 492]];
      for (const [label, x] of headings) textAt(label, x, y - 13, 7.5, "F2");
    } else {
      const headings: Array<[string, number]> = [["Item", 42], ["Qty", 337], ["Rate", 402], ["Amount", 494]];
      for (const [label, x] of headings) textAt(label, x, y - 13, 7.5, "F2");
    }
    page.y -= 24;
  };

  const renderTableRow = (row: typeof input.items[number]) => {
    const nameLines = wrapText(row.name, showTaxBreakdown ? 27 : showHsn ? 38 : 46).slice(0, 3);
    const rowHeight = Math.max(22, nameLines.length * 10 + 8);
    const moved = ensureSpace(rowHeight + 26);
    if (moved) renderTableHeader();
    const top = page.y;
    hline(top, 36, 559, 0.88, 0.4);
    let nameY = top - 13;
    for (const nameLine of nameLines) {
      textAt(nameLine, 42, nameY, 7.5);
      nameY -= 10;
    }

    if (showTaxBreakdown) {
      textAt(row.hsnCode ?? "-", 211, top - 13, 7);
      textRight(row.quantity, 286, top - 13, 7);
      textRight(row.rate, 337, top - 13, 7);
      textRight(row.taxableValue ?? row.amount, 393, top - 13, 7);
      textRight(row.gstRate ?? "0", 433, top - 13, 7);
      textRight(row.cgstAmount ?? "0", 477, top - 13, 7);
      textRight(row.sgstAmount ?? "0", 518, top - 13, 7);
      textRight(row.igstAmount ?? "0", 558, top - 13, 7);
    } else if (showHsn) {
      textAt(row.hsnCode ?? "-", 282, top - 13, 7.5);
      textRight(row.quantity, 382, top - 13, 7.5);
      textRight(row.rate, 466, top - 13, 7.5);
      textRight(row.amount, 556, top - 13, 7.5);
    } else {
      textRight(row.quantity, 389, top - 13, 7.5);
      textRight(row.rate, 466, top - 13, 7.5);
      textRight(row.amount, 556, top - 13, 7.5);
    }
    page.y = top - rowHeight;
  };

  renderTableHeader();
  for (const row of input.items) renderTableRow(row);
  hline(page.y, 36, 559, 0.78, 0.7);
  page.y -= 18;

  // Keep totals together and visually distinct from the item table.
  ensureSpace(210);
  sectionTitle("SUMMARY");
  const totals: Array<[string, string]> = [["Items Total", input.itemsTotal]];
  if (input.transportationCharge !== "0" && input.transportationCharge !== "0.00") {
    totals.push(["Transportation", input.transportationCharge]);
  }
  if (showTaxBreakdown) {
    totals.push(["Taxable Amount", input.taxableAmount]);
    if (Number(input.cgstAmount || 0)) totals.push(["CGST", input.cgstAmount!]);
    if (Number(input.sgstAmount || 0)) totals.push(["SGST", input.sgstAmount!]);
    if (Number(input.igstAmount || 0)) totals.push(["IGST", input.igstAmount!]);
    totals.push(["GST Total", input.gstAmount]);
  }
  for (const [label, value] of totals) {
    textAt(label, 350, page.y, 8);
    textRight(value, 559, page.y, 8, "F2");
    page.y -= 14;
  }
  hline(page.y + 4, 350, 559, 0.7, 0.7);
  textAt("GRAND TOTAL", 350, page.y - 8, 10, "F2");
  textRight(input.grandTotal, 559, page.y - 8, 12, "F2");
  page.y -= 30;

  if (input.amountInWords) {
    textAt("Amount in Words", 36, page.y, 8, "F2");
    page.y -= 12;
    writeWrapped(input.amountInWords, 36, 8, 90, 11);
    page.y -= 3;
  }
  textAt(isCancelled ? "Paid at issue" : "Paid", 350, page.y, 8);
  textRight(input.paid, 559, page.y, 8, "F2");
  page.y -= 14;
  textAt(isCancelled ? "Outstanding at issue" : "Outstanding", 350, page.y, 8);
  textRight(input.due, 559, page.y, 8, "F2");
  page.y -= 20;

  if (input.transportationNotes) {
    ensureSpace(50);
    sectionTitle("TRANSPORTATION NOTES");
    writeWrapped(input.transportationNotes, 44, 8, 95, 11);
    page.y -= 4;
  }
  if (input.invoiceTerms) {
    ensureSpace(50);
    sectionTitle("TERMS / NOTES");
    writeWrapped(input.invoiceTerms, 44, 8, 95, 11);
    page.y -= 4;
  }

  ensureSpace(30, false);
  hline(page.y, 36, 559, 0.82, 0.5);
  page.y -= 14;
  textAt("Thank you for your business.", 36, page.y, 8, "F2");
  textRight("Computer-generated invoice", 559, page.y, 7);

  const pageContents = pages.map((entry) => entry.commands.join("\n"));
  const pageCount = pageContents.length;
  const regularFontId = 1;
  const boldFontId = 2;
  const firstContentId = 3;
  const pagesId = firstContentId + pageCount;
  const firstPageId = pagesId + 1;
  const catalogId = firstPageId + pageCount;
  const objects: string[] = [];
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");

  for (const content of pageContents) {
    objects.push(`<< /Length ${Buffer.byteLength(content, "utf8")} >>\nstream\n${content}\nendstream`);
  }
  const pageIds = Array.from({ length: pageCount }, (_, index) => firstPageId + index);
  objects.push(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageCount} >>`);
  for (let index = 0; index < pageCount; index += 1) {
    const contentId = firstContentId + index;
    objects.push(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${regularFontId} 0 R /F2 ${boldFontId} 0 R >> >> /Contents ${contentId} 0 R >>`);
  }
  objects.push(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);

  let pdf = "%PDF-1.4\n";
  const xref: number[] = [0];
  for (let index = 0; index < objects.length; index += 1) {
    xref.push(Buffer.byteLength(pdf, "utf8"));
    pdf += `${index + 1} 0 obj\n${objects[index]}\nendobj\n`;
  }
  const xrefPos = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let index = 1; index < xref.length; index += 1) {
    pdf += `${String(xref[index]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
  return Buffer.from(pdf, "utf8");
}
