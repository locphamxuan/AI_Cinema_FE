/** A whole number of thousand VND typed with dots, spaces or commas ("40.000.000"), NaN otherwise. */
export function parseVnd(text: string): number {
  const value = Number(text.replace(/[.\s,]/g, ''));
  return Number.isInteger(value) && value % 1000 === 0 ? value : Number.NaN;
}
