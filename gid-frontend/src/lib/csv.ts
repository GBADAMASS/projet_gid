export function csvCell(value: string | number): string {
  const text = String(value);
  const formulaLike = typeof value === 'string'
    && (/^[\t\r]/.test(text) || /^[\u0000-\u0020]*[=+\-@]/.test(text));
  const safeText = formulaLike ? `'${text}` : text;

  return `"${safeText.replace(/"/g, '""')}"`;
}
