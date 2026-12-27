interface Rsvp { name: string; attending: boolean; guests: number }

export function summarize(rsvps: Rsvp[]) {
  const attending = rsvps.filter((r) => r.attending);
  return {
    replies: rsvps.length,
    attending: attending.length,
    declined: rsvps.length - attending.length,
    guests: attending.reduce((sum, r) => sum + r.guests, 0),
  };
}

/** Folds case and accents, so "παπας" finds "Παπάς". */
export const fold = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ς/g, 'σ').replace(/\s+/g, ' ').trim();

/** Names that appear on more than one reply: probably the same household twice. */
export function repeatedNames(rsvps: Rsvp[]): Set<string> {
  const seen = new Set<string>(), repeated = new Set<string>();
  for (const { name } of rsvps) {
    const key = fold(name);
    if (seen.has(key)) repeated.add(key);
    seen.add(key);
  }
  return repeated;
}
