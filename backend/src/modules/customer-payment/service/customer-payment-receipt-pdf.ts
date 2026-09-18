const cleanText = (value: string) => String(value ?? "")
  .replace(/[\u0000-\u001f\u007f]/g, " ")
  .replace(/[\u2013\u2014]/g, "-")
  .replace(/\s+/g, " ")
  .trim();

const esc = (text: string) => cleanText(text)
  .replace(/\\/g, "\\\\")
  .replace(/\(/g, "\\(")
  .replace(/\)/g, "\\)");

function wrapText(value: string, maxChars = 82) {
  const text = cleanText(value);
  if (!text) return [];
  const lines: string[] = [];
  let current = "";
  for (const word of text.split(" ")) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
      continue;
    }
    if (current) {
      lines.push(current);
      current = "";
    }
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

export function buildCustomerPaymentReceiptPdf(input: {
  businessName: string;
  receiptNumber: string;
  customerName: string;
  customerMobile?: string | null;
  amount: string;
  paymentMethod: string;
  paymentDate: string;
  currentOutstanding: string;
  availableAdvance: string;
  status: string;
  receivedBy?: string | null;
  notes?: string | null;
}) {
  const lines: string[] = [];
  let y = 810;
  const line = (value: string, size = 10) => {
    for (const part of wrapText(value)) {
      if (y < 42) return;
      lines.push(`BT /F1 ${size} Tf 36 ${y} Td (${esc(part)}) Tj ET`);
      y -= size + 5;
    }
  };

  line(input.businessName, 15);
  line("PAYMENT RECEIPT", 13);
  line(`Receipt: ${input.receiptNumber}`);
  line(`Status: ${input.status}`);
  line(`Payment Date: ${input.paymentDate}`);
  y -= 6;
  line(`Customer: ${input.customerName}`, 11);
  if (input.customerMobile) line(`Mobile: ${input.customerMobile}`);
  y -= 6;
  line(input.status === "REVERSED" ? `Payment amount (reversed): ${input.amount}` : `Payment received: ${input.amount}`, 12);
  line(`Payment method: ${input.paymentMethod}`);
  line(`Current outstanding: ${input.currentOutstanding}`);
  line(`Available advance: ${input.availableAdvance}`);
  if (input.receivedBy) line(`Received by: ${input.receivedBy}`);
  if (input.notes) line(`Notes: ${input.notes}`);
  if (input.status === "REVERSED") {
    y -= 6;
    line("This payment has been reversed. This receipt reflects the current authoritative payment status.", 8);
  }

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
