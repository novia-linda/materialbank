import { weekStart } from '../veckoplanering/core/dates.js';

const fmtLabel = new Intl.DateTimeFormat('sv-FI', {
  timeZone: 'UTC',
  weekday: 'long',
  day: 'numeric',
  month: 'long'
});
const asDate = d => new Date(d + 'T12:00:00Z');
const shifts = (d, delta) => {
  const t = asDate(d);
  t.setUTCDate(t.getUTCDate() + delta);
  return t.toISOString().slice(0, 10);
};
const periodDate = (s, d) => s === 'undated' ? null : s === 'day' ? d : s === 'week' ? weekStart(d) : d.slice(0, 7) + '-01';
const monthFmt = new Intl.DateTimeFormat('sv-FI', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC'
});
const shortDate = new Intl.DateTimeFormat('sv-FI', {
  day: 'numeric',
  month: 'numeric',
  timeZone: 'UTC'
});
function weekText(d) {
  const th = asDate(shifts(d, 3)),
    y = th.getUTCFullYear(),
    first = new Date(Date.UTC(y, 0, 1, 12));
  const n = Math.ceil(((th - first) / 86400000 + 1) / 7);
  return 'Vecka ' + n + ' · ' + shortDate.format(asDate(d)) + '–' + shortDate.format(asDate(shifts(d, 6))) + ' ' + y;
}
const targetLabel = p => p.scope === 'undated' ? 'Utan datum' : p.scope === 'day' ? fmtLabel.format(asDate(p.date)) : p.scope === 'week' ? weekText(p.date) : monthFmt.format(asDate(p.date));
function catchDate(key, base) {
  const weekend = d => [0, 6].includes(asDate(d).getUTCDay());
  let d = base;
  if (key === '7') d = shifts(d, 7);else for (let i = 0; i < Number(key); i++) {
    do {
      d = shifts(d, 1);
    } while (weekend(d));
  }
  while (weekend(d)) d = shifts(d, 1);
  return d;
}
function periodEnd(task) {
  if (task.scope === 'week') return shifts(task.date, 6);
  if (task.scope === 'month') {
    const d = asDate(task.date);
    d.setUTCMonth(d.getUTCMonth() + 1, 0);
    return d.toISOString().slice(0, 10);
  }
  return task.date;
}

export { asDate, shifts, periodDate, monthFmt, fmtLabel, weekText, targetLabel, catchDate, periodEnd };
