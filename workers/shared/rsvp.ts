import { party } from '../../config/party.config';
import { HARD_MAX_GUESTS } from '../../config/schema';

export interface RsvpInput {
  name: string;
  attending: boolean;
  guests: number;
  message: string;
}

export type Validated = { ok: true; value: RsvpInput } | { ok: false; errors: Record<string, string> };

export const NAME_MAX = 100;
export const MESSAGE_MAX = 500;

/** Drops control and invisible direction-override characters that could garble the guest list. */
function clean(value: string, keepNewlines: boolean): string {
  const text = value
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u200B\u200E\u200F\u2028-\u202E\u2066-\u2069\uFEFF]/g, ' ');
  return keepNewlines ? text.replace(/\n{3,}/g, '\n\n').trim() : text.replace(/\s+/g, ' ').trim();
}

export function validateRsvp(body: unknown, maxGuests = party.rsvp.maxGuests): Validated {
  const errors: Record<string, string> = {};
  const b = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>;
  const limit = Math.min(maxGuests, HARD_MAX_GUESTS);

  const name = typeof b.name === 'string' ? clean(b.name, false) : '';
  if (name.length < 2) errors.name = 'Please enter your name or family name.';
  else if (name.length > NAME_MAX) errors.name = `Please keep the name under ${NAME_MAX} characters.`;

  if (typeof b.attending !== 'boolean') errors.attending = 'Please choose yes or no.';
  const attending = b.attending === true;

  let guests = 0;
  if (attending) {
    guests = typeof b.guests === 'number' ? b.guests : NaN;
    if (!Number.isInteger(guests) || guests < 1 || guests > limit)
      errors.guests = `Please enter a number from 1 to ${limit}, including yourself.`;
  }

  if (b.message !== undefined && typeof b.message !== 'string') errors.message = 'Please enter text only.';
  const message = typeof b.message === 'string' ? clean(b.message, true) : '';
  if (message.length > MESSAGE_MAX) errors.message = `Please keep the message under ${MESSAGE_MAX} characters.`;

  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value: { name, attending, guests, message } };
}
