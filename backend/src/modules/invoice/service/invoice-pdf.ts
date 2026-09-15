const esc = (text: string) => text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

export function buildInvoicePdf(input: {
  companyName: string;
  sellerGstin?: string | null;
  sellerAddress?: string | null;
  sellerStateCode?: string | null;
  invoiceNumber: string;
  documentType?: string | null;
  customerName: string;
  customerGstin?: string | null;
  customerAddress?: string | null;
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
}) {
  const lines: string[] = [];
  let y = 810;
  const line = (value: string, size = 9) => {
    if (y < 42) return;
    lines.push(`BT /F1 ${size} Tf 36 ${y} Td (${esc(value)}) Tj ET`);
    y -= size + 4;
  };

  line(input.companyName, 15);
  if (input.sellerAddress) line(`Supplier Address: ${input.sellerAddress}`);
  if (input.sellerGstin) line(`GSTIN: ${input.sellerGstin}${input.sellerStateCode ? ` | State Code: ${input.sellerStateCode}` : ""}`);
  line(`${input.documentType === "TAX_INVOICE" ? "TAX INVOICE" : input.documentType === "BILL_OF_SUPPLY" ? "BILL OF SUPPLY" : "INVOICE"}  |  No: ${input.invoiceNumber}`, 12);
  line(`Invoice Date: ${input.salesDate}`);
  if (input.pricingTaxMode) line(`Pricing: ${input.pricingTaxMode === "INCLUSIVE_OF_TAX" ? "Tax Inclusive" : "Tax Exclusive"}`);

  y -= 4;
  line(`Bill To: ${input.customerName}`, 10);
  if (input.customerAddress) line(`Customer Address: ${input.customerAddress}`);
  if (input.customerGstin) line(`Customer GSTIN: ${input.customerGstin}`);
  if (input.buyerStateCode) line(`Customer State Code: ${input.buyerStateCode}`);
  if (input.placeOfSupplyStateCode) line(`Place of Supply State Code: ${input.placeOfSupplyStateCode}`);

  y -= 6;
  const hasGstLines = input.items.some((row) => row.gstRate !== null && row.gstRate !== undefined);
  line(hasGstLines
    ? "Item | HSN | Qty | Rate | Taxable | GST% | CGST | SGST | IGST"
    : "Item | Qty | Rate | Amount", 9);
  for (const row of input.items) {
    if (hasGstLines) {
      line(`${row.name} | ${row.hsnCode ?? "-"} | ${row.quantity} | ${row.rate} | ${row.taxableValue ?? row.amount} | ${row.gstRate ?? "0"} | ${row.cgstAmount ?? "0"} | ${row.sgstAmount ?? "0"} | ${row.igstAmount ?? "0"}`, 8);
    } else {
      line(`${row.name} | ${row.quantity} | ${row.rate} | ${row.amount}`, 8);
    }
    if (y < 150) break;
  }

  y -= 6;
  line(`Items Total: ${input.itemsTotal}`);
  line(`Transportation Charge: ${input.transportationCharge}`);
  line(`Taxable Amount: ${input.taxableAmount}`);
  if (input.cgstAmount !== null && input.cgstAmount !== undefined) line(`CGST: ${input.cgstAmount}`);
  if (input.sgstAmount !== null && input.sgstAmount !== undefined) line(`SGST: ${input.sgstAmount}`);
  if (input.igstAmount !== null && input.igstAmount !== undefined) line(`IGST: ${input.igstAmount}`);
  line(`GST Total: ${input.gstAmount}`);
  line(`Grand Total: ${input.grandTotal}`, 11);
  if (input.amountInWords) line(`Amount in Words: ${input.amountInWords}`, 8);
  line(`Received: ${input.paid} | Due: ${input.due}`);
  if (input.transportationNotes) line(`Transportation Notes: ${input.transportationNotes}`);
  if (input.documentType === "TAX_INVOICE") line("Tax values are preserved from the confirmed GST V2 invoice snapshot.", 8);

  const content = lines.join("\n");
  const objects: string[] = [];
  const add = (body: string) => { objects.push(body); return objects.length; };
  const font = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  const cont = add(`<< /Length ${Buffer.byteLength(content, "utf8")} >>\nstream\n${content}\nendstream`);
  const page = add(`<< /Type /Page /Parent 4 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${font} 0 R >> >> /Contents ${cont} 0 R >>`);
  const pages = add(`<< /Type /Pages /Kids [${page} 0 R] /Count 1 >>`);
  const catalog = add(`<< /Type /Catalog /Pages ${pages} 0 R >>`);

  let pdf = "%PDF-1.4\n";
  const xref: number[] = [0];
  for (let i = 0; i < objects.length; i += 1) {
    xref.push(Buffer.byteLength(pdf, "utf8"));
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefPos = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i < xref.length; i += 1) pdf += `${String(xref[i]).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer << /Size ${objects.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
  return Buffer.from(pdf, "utf8");
}
