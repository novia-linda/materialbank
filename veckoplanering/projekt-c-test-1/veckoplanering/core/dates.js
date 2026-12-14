

const dayMs = 86400000;
const pad = n => String(n).padStart(2, '0');
const iso = d => d.toISOString().slice(0, 10);
const monday = y => {
  const d = new Date(Date.UTC(y, 0, 4));
  return +d - (d.getUTCDay() + 6) % 7 * dayMs;
};
function parseWeek(s) {
  const m = /^(20\d{2})-W(\d{2})$/.exec(s.trim().toUpperCase());
  if (!m) return null;
  const year = Number(m[1]),
    w = Number(m[2]),
    start = monday(year) + (w - 1) * 7 * dayMs;
  return w > 0 && start < monday(year + 1) ? {
    key: year + '-W' + pad(w),
    start,
    year,
    w
  } : null;
}
function calendarWeek(t) {
  const d = new Date(t),
    dow = (d.getUTCDay() + 6) % 7,
    thursday = +d + (3 - dow) * dayMs;
  const y = new Date(thursday).getUTCFullYear();
  return y + '-W' + pad(Math.floor((thursday - monday(y)) / (7 * dayMs)) + 1);
}
const minutes = s => {
  const [h, m] = s.split(':').map(Number);
  return h * 60 + m;
};
const hr = n => n % 60 === 0 ? n / 60 + ' h' : Math.floor(n / 60) + ' h ' + n % 60 + ' min';
const hh = n => pad(Math.floor(n / 60)) + ':' + pad(n % 60);
const dateLabel = s => Number(s.slice(8)) + '.' + Number(s.slice(5, 7)) + '.';
const dateRange = p => Array.from({
  length: 7
}, (_, i) => iso(new Date(p.start + i * dayMs)));
function validPlanDate(d) {
  return typeof d === 'string' && /^20\d{2}-\d{2}-\d{2}$/.test(d) && Number.isFinite(+new Date(d + 'T12:00:00Z')) && new Date(d + 'T12:00:00Z').toISOString().slice(0, 10) === d;
}
function weekStart(d) {
  if (!validPlanDate(d)) return '';
  const t = new Date(d + 'T12:00:00Z');
  t.setUTCDate(t.getUTCDate() - (t.getUTCDay() + 6) % 7);
  return t.toISOString().slice(0, 10);
}

export { calendarWeek, dateLabel, dateRange, dayMs, hh, hr, iso, minutes, parseWeek, validPlanDate, weekStart };

// Finnish civil day. UTC midnight is only the calendar arithmetic representation.
const helsinki = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Helsinki', year: 'numeric', month: '2-digit', day: '2-digit'
});
export function localDate(time = Date.now()) {
  return helsinki.format(new Date(time));
}
export function todayUTC() {
  return new Date(localDate() + 'T00:00:00Z');
}
