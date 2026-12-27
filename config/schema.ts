/** Types, validation and date helpers for party.config.ts. No need to edit this file. */

export interface PartyConfig {
  event: {
    date: string | null;
    startTime: string | null;
    endTime: string | null;
    timeZone: string | null;
    location: { name: string | null; address: string | null; directionsUrl: string | null };
    dressCode: string | null;
  };
  rsvp: { deadline: string | null; maxGuests: number; contactNote: string | null };
  wording: {
    hosts: string;
    heroGreeting: string;
    heroTitle: string[];
    heroSubtitle: string;
    letterTitle: string;
    letter: string[];
    letterSignoff: string;
    detailsTitle: string;
    rsvpTitle: string;
    rsvpIntro: string;
    closingTitle: string;
    closingToast: string;
    closingMessage: string;
  };
  sharing: { title: string; description: string; imageAlt: string };
  images: { share: string; icon: string; letterPhoto: string | null; letterPhotoAlt: string };
  effects: { goldParticles: boolean; fireworks: boolean };
}

/** The database refuses more than this, whatever the config says. */
export const HARD_MAX_GUESTS = 50;

function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value);
}

const isTime = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** Returns plain-language problems; an empty list means the config is good. */
export function checkConfig(c: PartyConfig): string[] {
  const problems: string[] = [];
  const { date, startTime, endTime, timeZone, location } = c.event;
  if (date !== null && !isRealDate(date)) problems.push(`event.date "${date}" must be a real date like 2026-12-31.`);
  if (startTime !== null && !isTime(startTime)) problems.push(`event.startTime "${startTime}" must look like 20:00.`);
  if (endTime !== null && !isTime(endTime)) problems.push(`event.endTime "${endTime}" must look like 01:00.`);
  if (endTime !== null && startTime === null) problems.push('event.endTime needs event.startTime.');
  if (timeZone !== null && !isTimeZone(timeZone)) problems.push(`event.timeZone "${timeZone}" is not a known time zone.`);
  if (timeZone === null && (startTime !== null || c.rsvp.deadline !== null))
    problems.push('event.timeZone is needed once a start time or an RSVP deadline is set.');
  if (location.directionsUrl !== null && !/^https:\/\//.test(location.directionsUrl))
    problems.push('event.location.directionsUrl must start with https://');
  if (c.rsvp.deadline !== null && !isRealDate(c.rsvp.deadline))
    problems.push(`rsvp.deadline "${c.rsvp.deadline}" must be a real date like 2026-12-30.`);
  if (!Number.isInteger(c.rsvp.maxGuests) || c.rsvp.maxGuests < 1 || c.rsvp.maxGuests > HARD_MAX_GUESTS)
    problems.push(`rsvp.maxGuests must be a whole number from 1 to ${HARD_MAX_GUESTS}.`);
  return problems;
}

/** The instant a wall clock in `timeZone` shows this date and time. */
export function zonedInstant(date: string, time: string, timeZone: string): Date {
  const wanted = Date.parse(`${date}T${time}:00Z`);
  const format = new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
  const wallClockAt = (ms: number) => {
    const p = Object.fromEntries(format.formatToParts(ms).map((x) => [x.type, x.value]));
    return Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`);
  };
  // Two passes settle the offset, including close to a daylight-saving change.
  let guess = wanted;
  for (let i = 0; i < 2; i++) guess += wanted - wallClockAt(guess);
  return new Date(guess);
}

/** First instant after the deadline day, or null when replies never close. */
export function rsvpClosesAt(c: PartyConfig): Date | null {
  if (!c.rsvp.deadline || !c.event.timeZone) return null;
  const next = new Date(`${c.rsvp.deadline}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return zonedInstant(next.toISOString().slice(0, 10), '00:00', c.event.timeZone);
}

export function isRsvpOpen(c: PartyConfig, now = new Date()): boolean {
  const closes = rsvpClosesAt(c);
  return closes === null || now < closes;
}

export function formatDate(date: string, withYear = true): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric', ...(withYear ? { year: 'numeric' } : {}),
  }).format(new Date(`${date}T00:00:00Z`));
}

export function formatTime(time: string): string {
  const [h, m] = time.split(':').map(Number);
  const suffix = h < 12 ? 'AM' : 'PM';
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${suffix}`;
}

/** "Friday, January 1, 2027 at 5:00 PM", with only the parts that are known. */
export function whenLine(c: PartyConfig): string | null {
  const { date, startTime } = c.event;
  if (!date) return null;
  return startTime ? `${formatDate(date)} at ${formatTime(startTime)}` : formatDate(date);
}

export function directionsUrl(c: PartyConfig): string | null {
  const { directionsUrl: url, address } = c.event.location;
  if (url) return url;
  return address ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}` : null;
}
