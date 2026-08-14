const esc = (text: string) => text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

export function buildInvoicePdf(input: {
  companyName: string;
  invoiceNumber: string;
  customerName: string;
  salesDate: string;
  items: Array<{ name: string; quantity: string; rate: string; amount: string }>;
  materialTotal: string;
  transportationCharge: string;
  taxableAmount: string;
  gstAmount: string;
  grandTotal: string;
  paid: string;
  due: string;
  transportationNotes?: string | null;
}) {
  const lines: string[] = [];
  let y = 810;
  const line = (value: string, size = 10) => {
    lines.push(`BT /F1 ${size} Tf 40 ${y} Td (${esc(value)}) Tj ET`);
    y -= size + 4;
  };

  line(input.companyName, 14);
  line(`Invoice: ${input.invoiceNumber}`, 12);
  line(`Customer: ${input.customerName}`);
  line(`Sales Date: ${input.salesDate}`);
  y -= 6;
  line("Item | Qty | Rate | Amount", 10);
  for (const row of input.items) {
    line(`${row.name} | ${row.quantity} | ${row.rate} | ${row.amount}`, 9);
    if (y < 120) break;
  }
  y -= 6;
  line(`Material Total: ${input.materialTotal}`);
  line(`Transportation Charge: ${input.transportationCharge}`);
  line(`Taxable Amount: ${input.taxableAmount}`);
  line(`GST: ${input.gstAmount}`);
  line(`Grand Total: ${input.grandTotal}`);
  line(`Received: ${input.paid} | Due: ${input.due}`);
  if (input.transportationNotes) line(`Transportation Notes: ${input.transportationNotes}`);

  const content = lines.join("\n");
  const objects: string[] = [];
  const add = (body: string) => {
    objects.push(body);
    return objects.length;
  };

  const font = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  const cont = add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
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
