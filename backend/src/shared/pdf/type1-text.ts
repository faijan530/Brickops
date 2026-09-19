/**
 * Safe text preparation for the server's PDF Standard Type1 renderers.
 *
 * Type1 Helvetica has no embedded Unicode font. Raw UTF-8 bytes would produce
 * viewer-dependent corruption. ASCII is preserved, Latin diacritics are
 * transliterated when possible, and unsupported original code points are
 * represented deterministically as [U+XXXX].
 */
export function cleanType1PdfText(value: unknown): string {
  const sanitized = String(value ?? "")
    .replace(/₹/g, "Rs ")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/[\u2013\u2014]/g, "-");

  return Array.from(sanitized)
    .map((char) => {
      const codePoint = char.codePointAt(0) ?? 0;
      if (codePoint >= 0x20 && codePoint <= 0x7e) return char;

      const decomposed = Array.from(char.normalize("NFKD"));
      const first = decomposed[0];
      const firstCode = first?.codePointAt(0) ?? 0;
      if (
        first &&
        firstCode >= 0x20 &&
        firstCode <= 0x7e &&
        decomposed.slice(1).every((part) => /\p{M}/u.test(part))
      ) {
        return first;
      }

      return `[U+${codePoint.toString(16).toUpperCase().padStart(4, "0")}]`;
    })
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

export function escapeType1PdfLiteral(value: unknown): string {
  return cleanType1PdfText(value)
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}
