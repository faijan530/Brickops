type FontKey = "F1" | "F2";

type PdfPage = {
  commands: string[];
  y: number;
};

const cleanText = (value: string) => value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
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
    const page: PdfPage = { commands: [], y: 806 };
    pages.push(page);
    return page;
  };
  let page = newPage();

  const rawLine = (value: string, size = 9, font: FontKey = "F1", x = 36) => {
    page.commands.push(`BT /${font} ${size} Tf ${x} ${page.y} Td (${esc(value)}) Tj ET`);
    page.y -= size + 5;
  };

  const line = (value: string, size = 9, font: FontKey = "F1", x = 36, maxChars = 100) => {
    const wrapped = wrapText(value, maxChars);
    for (const part of wrapped.length ? wrapped : [""]) {
      if (page.y < 48) page = newPage();
      rawLine(part, size, font, x);
    }
  };

  const spacer = (points = 8) => { page.y -= points; };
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
  const itemHeading = showTaxBreakdown
    ? "Item | HSN | Qty | Rate | Taxable | GST% | CGST | SGST | IGST"
    : showHsn
      ? "Item | HSN | Qty | Rate | Amount"
      : "Item | Qty | Rate | Amount";

  const renderContinuationHeader = () => {
    line(`${input.companyName}  |  ${documentTitle} ${input.invoiceNumber}${isCancelled ? "  |  CANCELLED" : ""}`, 10, "F2");
    spacer(4);
  };

  const renderItemHeading = () => line(itemHeading, 8, "F2", 36, 120);

  // Text-first professional header: logo is intentionally optional in P2A-E13.
  line(input.companyName, 16, "F2", 36, 70);
  if (input.sellerLegalName && cleanText(input.sellerLegalName) !== cleanText(input.companyName)) {
    line(`Legal Name: ${input.sellerLegalName}`, 8);
  }
  if (input.sellerAddress) line(input.sellerAddress, 9, "F1", 36, 105);
  const sellerLocation = [input.sellerState, input.sellerPostalCode].filter(Boolean).join(" - ");
  if (sellerLocation && !input.sellerAddress?.includes(sellerLocation)) line(sellerLocation, 9);
  if (input.sellerGstin) {
    line(`GSTIN: ${input.sellerGstin}${input.sellerStateCode ? `  |  State Code: ${input.sellerStateCode}` : ""}`, 9);
  }
  const sellerContact = [input.sellerPhone ? `Phone: ${input.sellerPhone}` : null, input.sellerEmail ? `Email: ${input.sellerEmail}` : null]
    .filter(Boolean)
    .join("  |  ");
  if (sellerContact) line(sellerContact, 8);

  spacer(8);
  line(documentTitle, 14, "F2");
  if (isCancelled) line("CANCELLED / VOID — retained for document history", 12, "F2");
  line(`Invoice No: ${input.invoiceNumber}  |  Invoice Date: ${input.salesDate.slice(0, 10)}`, 9, "F2");
  if (input.pricingTaxMode) line(`Pricing: ${input.pricingTaxMode === "INCLUSIVE_OF_TAX" ? "Tax Inclusive" : "Tax Exclusive"}`, 8);

  spacer(8);
  line("BILL TO", 10, "F2");
  line(input.customerName, 10, "F2");
  if (input.customerAddress) line(input.customerAddress, 9, "F1", 36, 105);
  const customerLocation = [input.customerState, input.customerPostalCode].filter(Boolean).join(" - ");
  if (customerLocation && !input.customerAddress?.includes(customerLocation)) line(customerLocation, 9);
  const customerContact = [input.customerMobile ? `Phone: ${input.customerMobile}` : null, input.customerEmail ? `Email: ${input.customerEmail}` : null]
    .filter(Boolean)
    .join("  |  ");
  if (customerContact) line(customerContact, 8);
  if (input.customerGstin) line(`GSTIN: ${input.customerGstin}`, 9);
  if (input.buyerStateCode) line(`Customer State Code: ${input.buyerStateCode}`, 8);
  if (input.placeOfSupplyStateCode) line(`Place of Supply State Code: ${input.placeOfSupplyStateCode}`, 8);

  spacer(10);
  renderItemHeading();

  for (const row of input.items) {
    const itemLine = showTaxBreakdown
      ? `${row.name} | ${row.hsnCode ?? "-"} | ${row.quantity} | ${row.rate} | ${row.taxableValue ?? row.amount} | ${row.gstRate ?? "0"} | ${row.cgstAmount ?? "0"} | ${row.sgstAmount ?? "0"} | ${row.igstAmount ?? "0"}`
      : showHsn
        ? `${row.name} | ${row.hsnCode ?? "-"} | ${row.quantity} | ${row.rate} | ${row.amount}`
        : `${row.name} | ${row.quantity} | ${row.rate} | ${row.amount}`;
    const wrappedItemLines = wrapText(itemLine, 118);
    const requiredHeight = Math.max(1, wrappedItemLines.length) * 13;
    if (page.y - requiredHeight < 48) {
      page = newPage();
      renderContinuationHeader();
      renderItemHeading();
    }
    for (const part of wrappedItemLines.length ? wrappedItemLines : [""]) rawLine(part, 8, "F1", 36);
  }

  // Keep the important totals block together instead of splitting it awkwardly.
  if (page.y < 230) {
    page = newPage();
    renderContinuationHeader();
  }
  spacer(10);
  line("TOTALS", 10, "F2");
  line(`Items Total: ${input.itemsTotal}`);
  if (input.transportationCharge !== "0" && input.transportationCharge !== "0.00") {
    line(`Transportation Charge: ${input.transportationCharge}`);
  }
  if (showTaxBreakdown) line(`Taxable Amount: ${input.taxableAmount}`);
  if (showTaxBreakdown && input.cgstAmount !== null && input.cgstAmount !== undefined && input.cgstAmount !== "0" && input.cgstAmount !== "0.00") line(`CGST: ${input.cgstAmount}`);
  if (showTaxBreakdown && input.sgstAmount !== null && input.sgstAmount !== undefined && input.sgstAmount !== "0" && input.sgstAmount !== "0.00") line(`SGST: ${input.sgstAmount}`);
  if (showTaxBreakdown && input.igstAmount !== null && input.igstAmount !== undefined && input.igstAmount !== "0" && input.igstAmount !== "0.00") line(`IGST: ${input.igstAmount}`);
  if (showTaxBreakdown) line(`GST Total: ${input.gstAmount}`);
  line(`GRAND TOTAL: ${input.grandTotal}`, 12, "F2");
  if (input.amountInWords) line(`Amount in Words: ${input.amountInWords}`, 8, "F1", 36, 105);
  line(`Paid: ${input.paid}  |  Outstanding: ${input.due}`, 10, "F2");

  if (input.transportationNotes) {
    spacer(8);
    line(`Transportation Notes: ${input.transportationNotes}`, 8, "F1", 36, 105);
  }
  if (input.invoiceTerms) {
    spacer(8);
    line("Terms / Notes", 9, "F2");
    line(input.invoiceTerms, 8, "F1", 36, 105);
  }
  if (input.documentType === "TAX_INVOICE") {
    spacer(6);
    line("Tax values are preserved from the confirmed GST V2 invoice snapshot.", 7);
  }

  const pageContents = pages.map((entry) => entry.commands.join("\n"));
  const pageCount = pageContents.length;

  // Object layout: 1 regular font, 2 bold font, then all content streams,
  // pages root, page objects, catalog. Page objects can safely reference the
  // already-known future pages-root object id.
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
  for (let index = 1; index < xref.length; index += 1) pdf += `${String(xref[index]).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer << /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
  return Buffer.from(pdf, "utf8");
}
