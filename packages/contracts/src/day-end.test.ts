import { expect, it } from 'vitest';
import fixtures from '../fixtures/day-end.json' with { type: 'json' };
import { lastInstantOfDay, localDateOf } from './timezone.js';

it.each(fixtures)('el final del dia $day a $zone', ({ zone, day, instant }) => {
  expect(lastInstantOfDay(zone, day)).toBe(instant);
  expect(localDateOf(zone, new Date(instant))).toBe(day);
  expect(localDateOf(zone, new Date(Date.parse(instant) + 1))).not.toBe(day);
});
