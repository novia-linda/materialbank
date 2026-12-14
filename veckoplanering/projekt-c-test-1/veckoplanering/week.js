import { $, category, duration, editable, isCourseLog, kindOf, labels, node, role, roles, weekdays, workIcon, workLabels } from './ui.js';
import { dateLabel, dateRange, hh, hr, minutes, parseWeek } from './core/dates.js';
import { state } from './state.js';
import { enablePlanGesture, setupTrack } from './gestures.js';
import { syncView } from './view.js';
import { paintTodo } from './gold.js';

function makeBlock(b, compact = false) {
  const kind = role(b);
  const btn = node('button', 'block ' + category(b) + (isCourseLog(b) ? ' workLog' : '') + ' role-' + kind + (b.done ? ' done' : '') + (compact ? ' mini' : ''));
  btn.dataset.block = b.id;
  btn.type = 'button';
  if (!compact) btn.append(node('time', '', b.start ? b.start + '–' + b.end : 'Hela dagen · utan klockslag'));
  const heading = node('strong');
  if (editable(b) || isCourseLog(b)) heading.append(workIcon(kindOf(b)));
  heading.append(node('span', '', (b.done ? '✓ ' : '') + b.title));
  btn.append(heading);
  btn.setAttribute('aria-label', (editable(b) ? workLabels[kindOf(b)] : roles[kind]) + ': ' + (b.done ? 'klart, ' : '') + b.title + (b.start ? ', ' + b.start + ' till ' + b.end : ''));
  btn.title = (editable(b) ? workLabels[kindOf(b)] : roles[kind]) + ': ' + b.title;
  btn.addEventListener('click', () => {
    if (Date.now() >= Number(btn.dataset.suppressClick || 0)) callbacks.open(b.id);
  });
  return btn;
}
function layout(items) {
  const result = [];
  let group = [],
    end = 0;
  function flush() {
    const ends = [];
    for (const a of group) {
      const k = ends.findIndex(x => x <= minutes(a.start));
      a.lane = k === -1 ? ends.length : k;
      ends[a.lane] = minutes(a.end);
    }
    for (const a of group) result.push({
      ...a,
      lanes: ends.length
    });
    group = [];
    end = 0;
  }
  for (const b of items) {
    const start = minutes(b.start);
    if (group.length && start >= end) flush();
    group.push({
      ...b
    });
    end = Math.max(end, minutes(b.end));
  }
  flush();
  return result;
}
function render() {
  $('plan').hidden = false;
  $('empty').hidden = true;
  const p = parseWeek(state.current),
    ds = dateRange(p);
  $('subtitle').textContent = 'Vecka ' + p.w + ' · ' + dateLabel(ds[0]) + '–' + dateLabel(ds[6]) + p.year;
  $('summary').textContent = state.data.summary || '';
  const actionable = state.data.blocks.filter(b => b.category !== 'buffer'),
    timed = actionable.filter(b => b.start);
  let sum = 0;
  for (const day of ds) {
    let until = 0;
    for (const b of timed.filter(b => b.date === day).sort((a, b) => minutes(a.start) - minutes(b.start))) {
      const start = minutes(b.start),
        end = minutes(b.end);
      sum += Math.max(0, end - Math.max(start, until));
      until = Math.max(until, end);
    }
  }
  const target = Number.isFinite(state.data.targetMinutes) ? state.data.targetMinutes : null;
  const budgetKeys = ['admin', 'digi'];
  const budgetValues = budgetKeys.map(k => Number.isInteger(state.data.budgets?.[k]) && state.data.budgets[k] >= 0 ? state.data.budgets[k] : null);
  const totalFor = (k, p) => timed.filter(b => b.category === k && p(b)).reduce((acc, b) => acc + minutes(b.end) - minutes(b.start), 0);
  const bookedValues = budgetKeys.map(k => totalFor(k, b => role(b) === 'fixed'));
  const loggedValues = budgetKeys.map(k => totalFor(k, b => role(b) !== 'fixed' && (b.origin === 'log' || b.done)));
  const remaining = budgetValues.reduce((acc, n, i) => acc + (n === null ? 0 : Math.max(0, n - loggedValues[i])), 0);
  const stats = [['I schemat', hr(sum)], ...(target === null ? [] : [['Veckoram', hr(target)]]), ['Gjorda', actionable.filter(b => b.done).length + ' / ' + actionable.length]];
  $('stats').replaceChildren(...stats.map(([name, value]) => {
    const e = node('div', 'stat');
    e.append(node('small', '', name + ' '), node('strong', '', value));
    return e;
  }));
  const summaryRows = budgetKeys.map((k, i) => {
    const e = node('div', 'budgetRow');
    const n = budgetValues[i],
      used = loggedValues[i];
    e.append(node('strong', '', labels[k]));
    if (bookedValues[i]) e.append(node('div', 'bookedTime', hr(bookedValues[i]) + ' bokat'));
    e.append(node('span', '', hr(used) + ' loggat' + (n === null ? '' : ' av ' + hr(n) + ' obokad budget')));
    if (n !== null && used > n) e.append(node('p', 'warning', hr(used - n) + ' över budget'));
    return e;
  });
  const side = node('section', 'sideWork');
  side.append(node('h3', '', 'I kalendern'));
  for (const k of ['plan', 'grading']) {
    const row = node('div', 'budgetRow'),
      line = node('div', 'workLine'),
      group = new Map();
    const blocks = timed.filter(b => editable(b) && kindOf(b) === k);
    line.append(workIcon(k), node('strong', '', workLabels[k] + ' · ' + hr(blocks.reduce((s, b) => s + duration(b), 0))));
    row.append(line);
    for (const b of blocks) group.set(b.title, (group.get(b.title) || 0) + duration(b));
    if (group.size) {
      const list = node('ul');
      for (const [name, m] of group) list.append(node('li', '', name + ' · ' + hr(m)));
      row.append(list);
    }
    side.append(row);
    const logged = timed.filter(b => isCourseLog(b) && kindOf(b) === k);
    if (logged.length) {
      const done = node('p', 'workLine');
      done.append(workIcon(k), node('strong', '', workLabels[k] + ' · ' + hr(logged.reduce((sum, b) => sum + duration(b), 0)) + ' loggat'));
      side.append(done);
    }
  }
  $('budget').replaceChildren(node('h3', '', 'Admin och Digimentor'), ...summaryRows, ...(budgetValues.some(n => n !== null) ? [node('p', 'muted', hr(remaining) + ' kvar att använda')] : []), side);
  const used = new Set(actionable.map(role));
  const examples = [['fixed', 'booked', 'Bokat'], ['planned', 'ai', 'Planering', 'plan'], ['planned', 'ai', 'Rättning', 'grading'], ['due', 'deadline', roles.due], ['logged', 'digi', roles.logged]];
  $('legend').replaceChildren(...examples.filter(([k]) => used.has(k) || k === 'fixed' || k === 'planned').map(([k, c, title, w]) => {
    const row = node('div', 'legendItem');
    const swatch = node('i', 'swatch ' + c + ' role-' + k);
    swatch.setAttribute('aria-hidden', 'true');
    row.append(swatch);
    if (w) row.append(workIcon(w));
    row.append(node('div', '', title));
    return row;
  }));
  const daily = ds.map(d => actionable.filter(b => b.date === d).sort((a, b) => (a.start || '').localeCompare(b.start || '')));
  const low = Math.min(480, ...timed.map(b => Math.floor(minutes(b.start) / 60) * 60));
  const high = Math.max(1080, ...timed.map(b => Math.ceil(minutes(b.end) / 60) * 60));
  const grid = $('weekgrid'),
    list = $('list'),
    tracks = [];
  grid.replaceChildren();
  list.replaceChildren();
  grid.style.setProperty('--height', (high - low) / 60 * 64 + 'px');
  grid.append(node('div', 'dayHead', 'Tid'), ...ds.map((d, i) => {
    const e = node('div', 'dayHead' + (i > 4 ? ' weekend' : ''));
    e.append(node('strong', '', weekdays[i]), node('small', '', dateLabel(d)));
    return e;
  }));
  const rail = node('div', 'hourrail');
  for (let n = low; n < high; n += 60) {
    const e = node('span', '', hh(n));
    e.style.top = (n - low) / 60 * 64 + 'px';
    rail.append(e);
  }
  grid.append(rail);
  daily.forEach((bs, i) => {
    const track = node('div', 'track' + (i > 4 ? ' weekend' : '')),
      section = node('section');
    tracks.push({
      track,
      day: ds[i]
    });
    section.append(node('h3', '', weekdays[i] + ' ' + dateLabel(ds[i])));
    if (bs.length) section.append(...bs.filter(b => b.start).map(b => makeBlock(b)));else section.append(node('small', '', 'Inget planerat'));
    const tasks = node('div', 'todoDay');
    tasks.dataset.todoDate = ds[i];
    section.append(tasks);
    section.append(...bs.filter(b => !b.start).map(b => makeBlock(b)));
    list.append(section);
    for (const b of layout(bs.filter(b => b.start))) {
      const dur = minutes(b.end) - minutes(b.start);
      const el = makeBlock(b, dur <= 30);
      el.style.setProperty('--top', (minutes(b.start) - low) / 60 * 64 + 1 + 'px');
      el.style.setProperty('--size', Math.max(14, dur / 60 * 64 - 2) + 'px');
      el.style.setProperty('--left', 'calc(' + b.lane / b.lanes * 100 + '% + 2px)');
      el.style.setProperty('--width', 'calc(' + 100 / b.lanes + '% - 4px)');
      if (editable(b)) enablePlanGesture(el, b, tracks, low, high);
      track.append(el);
    }
    setupTrack(track, ds[i], bs, low, high);
    grid.append(track);
  });
  const todoRail = node('div', 'todoCell todoRail', 'Att göra');
  todoRail.dataset.todoRail = '1';
  grid.append(todoRail);
  for (let i = 0; i < ds.length; i++) {
    const cell = node('div', 'todoCell');
    cell.dataset.todoDate = ds[i];
    grid.append(cell);
  }
  if (actionable.some(b => !b.start)) grid.append(node('small', 'deadlineCell', 'Heldag'), ...daily.map((bs, i) => {
    const e = node('div', 'deadlineCell' + (i > 4 ? ' weekend' : ''));
    e.append(...bs.filter(b => !b.start).map(b => makeBlock(b, true)));
    return e;
  }));
  syncView();
  paintTodo();
}

export { render };

let callbacks;
export function initWeek(handlers) {
  callbacks = handlers;
}
