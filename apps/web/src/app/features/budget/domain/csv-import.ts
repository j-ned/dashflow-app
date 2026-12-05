import { ParsedTransaction, CsvMapping } from './models/parsed-transaction.model';

export function parseCsv(text: string): { headers: string[]; rows: string[][] } {
  const lines = text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);
  const [header, ...body] = lines;
  if (header === undefined) return { headers: [], rows: [] };
  const delim = (header.match(/;/g)?.length ?? 0) >= (header.match(/,/g)?.length ?? 0) ? ';' : ',';
  const split = (line: string) => line.split(delim).map((c) => c.trim().replace(/^"(.*)"$/, '$1'));
  return { headers: split(header), rows: body.map(split) };
}

export function parseAmount(raw: string): number {
  const neg = /^\(.*\)$/.test(raw.trim()) || raw.trim().startsWith('-');
  const cleaned = raw.replace(/[()\s]/g, '').replace(/[^0-9.,-]/g, '');
  const norm = cleaned
    .replace(/\.(?=\d{3}(\D|$))/g, '')
    .replace(',', '.')
    .replace(/-/g, '');
  const n = Number(norm) || 0;
  return neg ? -n : n;
}

/**
 * Date ISO `YYYY-MM-DD` d'une cellule de relevé, ou `null` si elle est absente ou impossible
 * (ligne de total « Solde au… », 31/02) : la ligne est alors écartée de l'import.
 */
export function parseDate(raw: string, format: CsvMapping['dateFormat']): string | null {
  const t = raw.trim();
  if (format === 'YYYY-MM-DD') return validIsoDate(t.slice(0, 10));
  const [a, b, y] = t.split(/[/.-]/);
  const dd = format === 'DD/MM/YYYY' ? a : b;
  const mm = format === 'DD/MM/YYYY' ? b : a;
  if (dd === undefined || mm === undefined || y === undefined) return null;
  return validIsoDate(`${y}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`);
}

function validIsoDate(iso: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const date = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(iso) ? iso : null;
}

export type MappedRows = {
  readonly transactions: readonly ParsedTransaction[];
  /** Lignes écartées faute de date lisible. */
  readonly skipped: number;
};

export function mapRows(rows: string[][], m: CsvMapping): MappedRows {
  const transactions: ParsedTransaction[] = [];
  for (const r of rows) {
    const date = parseDate(r[m.dateCol] ?? '', m.dateFormat);
    if (date === null) continue;
    let amount: number;
    if (m.amountMode.kind === 'signed') amount = parseAmount(r[m.amountMode.col] ?? '0');
    else {
      const debit = parseAmount(r[m.amountMode.debitCol] ?? '0');
      const credit = parseAmount(r[m.amountMode.creditCol] ?? '0');
      amount = credit !== 0 ? Math.abs(credit) : -Math.abs(debit);
    }
    transactions.push({
      date,
      label: r[m.labelCol] ?? '',
      amount: Math.abs(amount),
      direction: amount >= 0 ? 'income' : 'expense',
    });
  }
  return { transactions, skipped: rows.length - transactions.length };
}
