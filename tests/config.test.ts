import { expect, it } from 'vitest';
import { fold, repeatedNames, summarize } from '../admin/src/summary';
import { party } from '../config/party.config';
import { checkConfig, directionsUrl, isRsvpOpen, type PartyConfig, zonedInstant } from '../config/schema';

const withEvent = (event: Partial<PartyConfig['event']>, rsvp: Partial<PartyConfig['rsvp']> = {}): PartyConfig => ({
  ...party, event: { ...party.event, ...event }, rsvp: { ...party.rsvp, ...rsvp },
});

it('accepts the real party.config.ts', () => expect(checkConfig(party)).toEqual([]));

it('explains configuration mistakes', () => {
  expect(checkConfig(withEvent({ date: '2026-02-30' }))[0]).toContain('real date');
  expect(checkConfig(withEvent({ startTime: '8pm', timeZone: 'Europe/Athens' }))[0]).toContain('startTime');
  expect(checkConfig(withEvent({ startTime: '20:00', timeZone: null }))[0]).toContain('timeZone');
  expect(checkConfig(withEvent({ timeZone: 'Mars/Base' }))[0]).toContain('not a known time zone');
});

it('turns local party time into the right instant', () => {
  expect(zonedInstant('2026-12-31', '20:00', 'America/Chicago').toISOString()).toBe('2027-01-01T02:00:00.000Z');
  expect(zonedInstant('2026-12-31', '20:00', 'Europe/Athens').toISOString()).toBe('2026-12-31T18:00:00.000Z');
  expect(zonedInstant('2026-07-01', '00:00', 'America/Chicago').toISOString()).toBe('2026-07-01T05:00:00.000Z');
});

it('keeps replies open through the whole deadline day, where the party is', () => {
  const c = withEvent({ timeZone: 'America/Chicago' }, { deadline: '2026-12-30' });
  expect(isRsvpOpen(c, new Date('2026-12-31T05:59:59Z'))).toBe(true);
  expect(isRsvpOpen(c, new Date('2026-12-31T06:00:00Z'))).toBe(false);
  expect(isRsvpOpen(withEvent({}, { deadline: null }), new Date('2030-01-01'))).toBe(true);
});

it('offers directions only when there is somewhere to go', () => {
  expect(directionsUrl(withEvent({ location: { name: 'Home', address: null, directionsUrl: null } }))).toBeNull();
  expect(directionsUrl(withEvent({ location: { name: null, address: '1 Test St & Co', directionsUrl: null } }))).toContain('1%20Test%20St%20%26%20Co');
});

it('adds up the dashboard figures and spots repeated names', () => {
  const r = (name: string, attending: boolean, guests: number) =>
    ({ id: name, name, attending, guests, message: '', source: 'guest' as const, createdAt: '', updatedAt: '' });
  const list = [r('Παπάς', true, 4), r('ΠΑΠΑΣ', true, 2), r('Smith', false, 0)];
  expect(summarize(list)).toEqual({ replies: 3, attending: 2, declined: 1, guests: 6 });
  expect([...repeatedNames(list)]).toEqual([fold('παπας')]);
});
