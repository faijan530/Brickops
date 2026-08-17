const escapePdf = (text: string) => text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

export function buildBillingDocumentPdf(input: {
  title: string;
  reference: string;
  subtitle?: string;
  lines: Array<{ label: string; value: string }>;
  footer?: string;
}) {
  const commands: string[] = [];
  let y = 800;

  const write = (value: string, size = 10, x = 48) => {
    commands.push(`BT /F1 ${size} Tf ${x} ${y} Td (${escapePdf(value)}) Tj ET`);
    y -= size + 7;
  };

  write("BrickOps by JASIQ Labs", 16);
  write(input.title, 14);
  write(input.reference, 11);
  if (input.subtitle) write(input.subtitle, 10);
  y -= 8;

  for (const row of input.lines) {
    write(`${row.label}: ${row.value}`, 10);
    if (y < 100) break;
  }

  if (input.footer) {
    y -= 12;
    write(input.footer, 8);
  }

  const content = commands.join("\n");
  const objects: string[] = [];
  const add = (body: string) => {
    objects.push(body);
    return objects.length;
  };

  const font = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  const stream = add(`<< /Length ${Buffer.byteLength(content, "utf8")} >>\nstream\n${content}\nendstream`);
  const page = add(`<< /Type /Page /Parent 4 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${font} 0 R >> >> /Contents ${stream} 0 R >>`);
  const pages = add(`<< /Type /Pages /Kids [${page} 0 R] /Count 1 >>`);
  const catalog = add(`<< /Type /Catalog /Pages ${pages} 0 R >>`);

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (let i = 0; i < objects.length; i += 1) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefPosition = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i += 1) pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer << /Size ${objects.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${xrefPosition}\n%%EOF`;
  return Buffer.from(pdf, "utf8");
}
