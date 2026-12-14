import { state } from './state.js';
import { todayUTC, calendarWeek, dayMs, parseWeek } from './core/dates.js';
import { $, node } from './ui.js';
import { pickWeek, reflectWeek } from './navigation.js?v=shared-1';

let pickerMonth = 0;
function showCalendar() {
  if (state.busy) return;
  const p = parseWeek($('week').value) || parseWeek(state.current),
    date = new Date(p.start + 3 * dayMs);
  pickerMonth = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1);
  $('calendarNotice').textContent = '';
  renderMonth();
  $('calendarDialog').showModal();
}
function shiftMonth(amount) {
  const d = new Date(pickerMonth);
  const next = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + amount, 1));
  if (next.getUTCFullYear() < 2000 || next.getUTCFullYear() > 2099) return;
  pickerMonth = +next;
  renderMonth();
}
function renderMonth() {
  const month = new Date(pickerMonth),
    y = month.getUTCFullYear(),
    m = month.getUTCMonth();
  const name = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric'
  }).format(month);
  $('monthHeading').textContent = name.charAt(0).toUpperCase() + name.slice(1);
  const first = pickerMonth - (month.getUTCDay() + 6) % 7 * dayMs;
  const nextMonth = Date.UTC(y, m + 1, 1),
    rows = [];
  const selected = parseWeek($('week').value)?.key || state.current;
  const today = todayUTC();
  const todayKey = calendarWeek(+today);
  const fullDay = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
  for (let t = first; t < nextMonth; t += 7 * dayMs) {
    const key = calendarWeek(t),
      weekAllowed = !!parseWeek(key);
    const tr = node('tr', key === selected ? 'selectedWeek' : key === todayKey ? 'currentWeek' : '');
    const th = node('th', 'weekCell'),
      w = node('button', '', key.slice(-2));
    th.scope = 'row';
    w.type = 'button';
    w.disabled = !weekAllowed;
    w.setAttribute('aria-label', 'Välj vecka ' + key.slice(-2) + ' år ' + key.slice(0, 4));
    if (key === selected) w.setAttribute('aria-current', 'true');
    w.onclick = () => pickWeek(key);
    th.append(w);
    tr.append(th);
    for (let i = 0; i < 7; i++) {
      const d = new Date(t + i * dayMs),
        td = node('td', d.getUTCMonth() === m ? '' : 'outside'),
        b = node('button', '', String(d.getUTCDate()));
      b.type = 'button';
      b.disabled = !weekAllowed;
      b.setAttribute('aria-label', fullDay.format(d) + ' · välj vecka ' + key.slice(-2));
      if (+d === +today) {
        b.className = 'todayDate';
        b.setAttribute('aria-current', 'date');
      }
      b.onclick = () => pickWeek(calendarWeek(+d));
      td.append(b);
      tr.append(td);
    }
    rows.push(tr);
  }
  $('monthDays').replaceChildren(...rows);
  $('prevMonth').disabled = y === 2000 && m === 0;
  $('nextMonth').disabled = y === 2099 && m === 11;
}
function goToToday() {
  return pickWeek(calendarWeek(+todayUTC()));
}
function initMonth() {
  $('weekPick').onclick = $('lowerPick').onclick = showCalendar;
  $('prevMonth').onclick = () => shiftMonth(-1);
  $('nextMonth').onclick = () => shiftMonth(1);
  $('weekToday').onclick = goToToday;
  $('closeCalendar').onclick = () => $('calendarDialog').close();
  $('calendarDialog').addEventListener('close', () => {
    $('week').value = state.current;
    reflectWeek(state.current);
  });
}

export { initMonth, showCalendar, goToToday };
