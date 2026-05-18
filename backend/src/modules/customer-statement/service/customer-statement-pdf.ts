type StatementPdfInput = {
  companyName: string;
  customerName: string;
  customerMobile?: string | null;
  customerGstin?: string | null;
  customerAddress?: string | null;
  statementPeriod: string;
  openingBalance: number;
  closingBalance: number;
  totalDebit: number;
  totalCredit: number;
  rows: Array<{
    date: string;
    entryType: string;
    debit: string;
    credit: string;
    balanceAfter: string;
    notes?: string | null;
  }>;
};

const escapePdfText = (text: string) =>
  text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

export function buildCustomerStatementPdf(input: StatementPdfInput): Buffer {
  const contentLines: string[] = [];
  let y = 810;
  const pushLine = (text: string, size = 10) => {
    contentLines.push(`BT /F1 ${size} Tf 40 ${y} Td (${escapePdfText(text)}) Tj ET`);
    y -= size + 4;
  };

  pushLine(input.companyName, 14);
  pushLine(`Customer Statement - ${input.customerName}`, 12);
  pushLine(`Period: ${input.statementPeriod}`);
  pushLine(`Mobile: ${input.customerMobile ?? "-"} | GSTIN: ${input.customerGstin ?? "-"}`);
  pushLine(`Address: ${input.customerAddress ?? "-"}`);
  pushLine(`Opening: ${input.openingBalance.toFixed(2)} | Closing: ${input.closingBalance.toFixed(2)}`);
  pushLine(`Total Debit: ${input.totalDebit.toFixed(2)} | Total Credit: ${input.totalCredit.toFixed(2)}`);
  y -= 6;
  pushLine("Date | Type | Debit | Credit | Balance | Notes", 10);

  for (const row of input.rows.slice(0, 120)) {
    const line = `${row.date} | ${row.entryType} | ${row.debit} | ${row.credit} | ${row.balanceAfter} | ${row.notes ?? "-"}`;
    pushLine(line, 9);
    if (y < 60) break;
  }

  const content = contentLines.join("\n");
  const objects: string[] = [];
  const addObj = (body: string) => {
    objects.push(body);
    return objects.length;
  };

  const fontObj = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  const contentObj = addObj(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  const pageObj = addObj(`<< /Type /Page /Parent 4 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontObj} 0 R >> >> /Contents ${contentObj} 0 R >>`);
  const pagesObj = addObj(`<< /Type /Pages /Kids [${pageObj} 0 R] /Count 1 >>`);
  const catalogObj = addObj(`<< /Type /Catalog /Pages ${pagesObj} 0 R >>`);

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
  pdf += `trailer << /Size ${objects.length + 1} /Root ${catalogObj} 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  return Buffer.from(pdf, "utf8");
}
