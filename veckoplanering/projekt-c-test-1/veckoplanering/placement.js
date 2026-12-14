import { dateRange, minutes, parseWeek } from './core/dates.js';
import { state } from './state.js';

const overlap = (blocks, day, start, end, skip) => blocks.some(b => b.id !== skip && b.category !== 'buffer' && b.date === day && b.start && minutes(b.start) < end && minutes(b.end) > start);
function validPlacement(date, start, end) {
  const a = minutes(start),
    z = minutes(end);
  return dateRange(parseWeek(state.current)).includes(date) && [a, z].every(n => Number.isInteger(n) && n % 15 === 0) && a >= 0 && z <= 1440 && z - a >= 15;
}

export { overlap, validPlacement };
