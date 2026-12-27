import type { AdminRsvp } from './index';

/** Spreadsheets run cells that start with these as formulas, so a guest's text must not. */
const quote = (value: string | number) => {
  const text = String(value);
  const safe = typeof value === 'string' && /^\s*[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
};

export function toCsv(rows: AdminRsvp[]): string {
  const lines = [
    ['Household', 'Attending', 'Guests', 'Message', 'Added by', 'First replied (UTC)', 'Last updated (UTC)'],
    ...rows.map((r) => [r.name, r.attending ? 'Yes' : 'No', r.guests, r.message, r.source, r.createdAt, r.updatedAt]),
  ];
  // The byte-order mark makes Excel read Greek names correctly.
  return '\uFEFF' + lines.map((l) => l.map(quote).join(',')).join('\r\n') + '\r\n';
}
