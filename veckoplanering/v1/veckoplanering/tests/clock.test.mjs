import test from 'node:test';
import assert from 'node:assert/strict';
import { localDate, todayUTC, calendarWeek } from '../core/dates.js';

test('Samma session går från söndag till måndag enligt finsk tid', t => {
  const clock = t.mock.method(Date, 'now', () => Date.parse('2026-12-13T21:59Z'));
  assert.equal(localDate(), '2026-12-13');
  assert.equal(calendarWeek(+todayUTC()), '2026-W50');
  clock.mock.mockImplementation(() => Date.parse('2026-12-13T22:01Z'));
  assert.equal(localDate(), '2026-12-14');
  assert.equal(calendarWeek(+todayUTC()), '2026-W51');
});
test('Finsk sommartid, vintertid och årsskifte', () => {
  assert.equal(localDate('2026-06-14T21:01Z'), '2026-06-15');
  assert.equal(localDate('2026-12-14T21:01Z'), '2026-12-14');
  assert.equal(localDate('2026-12-31T22:00Z'), '2027-01-01');
  assert.equal(calendarWeek(Date.parse('2027-01-01')), '2026-W53');
});
