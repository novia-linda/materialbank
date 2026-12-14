import { state } from './state.js';
import { buildGradeCourses, renderGrades } from './grading.js';
import { $, lock, node, option, status } from './ui.js';
import { syncView } from './view.js';
import { assertPrivate, explain, github, read } from './storage.js';
import { repo } from './core/github.js';
import { dateLabel, parseWeek } from './core/dates.js';
import { dateTimeKey, regCourses, regTime, regType, regTypes, safeNotion } from './courses.js';
import { exportSelection } from './moodle.js';

let renderTableMenu;
let canExport = false;
export function attachTableMenu(render) {
  renderTableMenu = render;
  render(canExport);
}
function syncTableMenu(eligible) {
  canExport = eligible;
  $('moodleExport').disabled = !eligible;
  renderTableMenu?.(eligible);
}

function resetTable() {
  state.whole = [];
  state.filtered = [];
  state.loadedTable = false;
  state.exportRows = [];
  buildGradeCourses();
  renderGrades();
  $('tableCourse').replaceChildren();
  state.chosenTypes.clear();
  syncTypes();
  $('tableType').open = false;
  $('tableBody').replaceChildren();
  $('registerCards').replaceChildren();
  $('tableHead').replaceChildren();
  $('exportList').replaceChildren();
  $('exportCode').value = '';
  $('exportTitle').value = '';
  $('tableSearch').value = '';
  $('tableFrom').value = '';
  $('tableTo').value = '';
  $('rowCount').textContent = '';
  syncTableMenu(false);
}
async function loadTable() {
  if (state.busy) return;
  if (!state.token) {
    syncView();
    status('Ange din GitHub-nyckel för att läsa kalenderregistret.');
    return;
  }
  lock(true);
  syncView();
  status('Hämtar kalenderregistret från privata GitHub …');
  let access = false;
  try {
    await assertPrivate();
    access = true;
    const head = await github(repo + '/commits/main');
    if (!/^[0-9a-f]{40}$/i.test(head.sha)) throw new Error('Kunde inte fastställa senaste versionen av kalendern.');
    const list = await github(repo + '/contents/veckoplanering/veckor?ref=' + encodeURIComponent(head.sha));
    if (!Array.isArray(list)) throw new Error('Kunde inte hitta veckofilerna.');
    const weeks = list.filter(f => f.type === 'file' && /^(20\d{2})-W\d{2}\.json$/.test(f.name)).map(f => f.name.slice(0, -5)).filter(parseWeek).sort();
    let next = 0;
    const results = [];
    await Promise.all(Array.from({
      length: Math.min(6, weeks.length)
    }, async () => {
      while (next < weeks.length) {
        const k = weeks[next++],
          {
            doc
          } = await read(k, head.sha);
        results.push(doc);
      }
    }));
    state.whole = results.flatMap(doc => doc.blocks.filter(b => b.category !== 'buffer').map(b => ({
      ...b,
      week: doc.week
    })));
    state.loadedTable = true;
    buildFilters();
    renderTable();
    buildGradeCourses();
    renderGrades();
    callbacks.connected(true);
    status('Visar ' + weeks.length + ' veckofiler från samma sparade version.');
  } catch (e) {
    state.loadedTable = false;
    if (!access || e.code === 401) {
      state.token = '';
      callbacks.connected(false);
      resetTable();
      callbacks.clearPlan('Anslut till GitHub för att visa din plan.');
    } else {
      state.whole = [];
      state.filtered = [];
      renderTable();
      buildGradeCourses();
      renderGrades();
    }
    status(e.code === 404 && access ? 'Veckofilerna gick inte att hitta.' : explain(e, 'access'), true);
  } finally {
    lock(false);
    syncView();
  }
}
function buildFilters() {
  const course = $('tableCourse'),
    c = course.value,
    found = new Map();
  for (const b of state.whole) for (const o of regCourses(b)) if (!found.has(o.code) || found.get(o.code) === o.code) found.set(o.code, o.name);
  const list = [...found].sort((a, b) => a[1].localeCompare(b[1], 'sv'));
  const duplicate = new Set(list.filter((o, i) => list.some((x, j) => i !== j && x[1] === o[1])).map(x => x[1]));
  course.replaceChildren(option('', 'Alla kurser'), ...list.map(([k, v]) => option(k, duplicate.has(v) ? v + ' (' + k + ')' : v)), option('_', 'Utan kurs'));
  course.value = c === '_' || found.has(c) ? c : '';
  syncTypes();
}
function filterRows() {
  const c = $('tableCourse').value,
    f = $('tableFrom').value,
    to = $('tableTo').value;
  const terms = $('tableSearch').value.trim().toLocaleLowerCase('sv').split(/\s+/).filter(Boolean);
  return state.whole.filter(b => {
    const cs = regCourses(b),
      type = regType(b);
    if (c === '_' ? cs.length : !!c && !cs.some(x => x.code === c)) return false;
    if (state.chosenTypes.size && !state.chosenTypes.has(type) || f && b.date < f || to && b.date > to) return false;
    const source = [b.title, b.lessonId, b.courseCode, regTypes[type], ...cs.flatMap(x => [x.code, x.name])].filter(Boolean).join(' ').toLocaleLowerCase('sv');
    return terms.every(x => source.includes(x));
  });
}
function sortValue(b, k) {
  if (k === 'course') return regCourses(b).map(x => x.name).join(', ');
  if (k === 'type') return regTypes[regType(b)];
  if (k === 'time') return regTime(b);
  if (k === 'date') return dateTimeKey(b);
  return b[k] || '';
}
function jumpWeek(w) {
  if (state.busy) return;
  state.mode = 'week';
  $('week').value = w;
  syncView();
  return callbacks.load();
}
function notionLink(url, label) {
  const href = safeNotion(url);
  if (!href) return null;
  const a = node('a', '', label);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}
function renderCards(rows) {
  const list = $('registerCards');
  const previous = new Set(Array.from(list.children).filter(x => x.open).map(x => x.dataset.row));
  if (!rows.length) {
    list.replaceChildren(node('p', 'muted', 'Inga rader matchar dina filter.'));
    return;
  }
  const cards = rows.map(b => {
    const item = node('details', 'regCard');
    item.dataset.row = b.week + ':' + b.id;
    item.open = previous.has(item.dataset.row);
    const summary = node('summary'),
      main = node('span'),
      meta = node('span', 'regCardMeta'),
      t = regType(b);
    const typ = node('span', 'rowKind t-' + t, regTypes[t]);
    const date = node('time', '', dateLabel(b.date) + b.date.slice(0, 4));
    date.dateTime = b.date;
    meta.append(typ, date);
    if (regTime(b)) meta.append(node('span', '', regTime(b)));
    main.append(node('strong', 'regCardTitle', (b.done ? '✓ ' : '') + b.title), meta);
    const toggle = node('span', 'cardToggle');
    toggle.append(node('span', 'more', 'Visa mer ＋'), node('span', 'less', 'Visa mindre −'));
    summary.append(main, toggle);
    const detail = node('div', 'cardDetails'),
      fields = node('dl');
    const pairs = [['Kurs', regCourses(b).map(c => c.name).join(' / ') || '—'], ['Lektions-ID', b.lessonId || '—'], ['Vecka', b.week]];
    if (!regTime(b)) pairs.push(['Tid', t === 'deadline' ? 'Inget klockslag angivet' : '—']);
    if (b.detail) pairs.push(['Detaljer', b.detail]);
    if (b.comment) pairs.push(['Din kommentar', b.comment]);
    for (const [name, value] of pairs) fields.append(node('dt', '', name), node('dd', '', value));
    const actions = node('div', 'cardActions'),
      go = node('button', '', 'Öppna vecka');
    go.type = 'button';
    go.onclick = () => jumpWeek(b.week);
    actions.append(go);
    const link = notionLink(b.url, 'Öppna i Notion');
    if (link) actions.append(link);
    detail.append(fields, actions);
    item.append(summary, detail);
    return item;
  });
  list.replaceChildren(...cards);
}
function renderTable() {
  state.filtered = filterRows().sort((a, b) => state.sortTable.dir * String(sortValue(a, state.sortTable.key)).localeCompare(String(sortValue(b, state.sortTable.key)), 'sv', {
    numeric: true
  }) || dateTimeKey(a).localeCompare(dateTimeKey(b)) || a.id.localeCompare(b.id));
  const heads = [['date', 'Datum'], ['time', 'Tid'], ['type', 'Typ'], ['title', 'Aktivitet'], ['course', 'Kurs'], ['lessonId', 'Lektions-ID'], ['links', 'Länkar']];
  const tr = node('tr');
  for (const [k, l] of heads) {
    const th = node('th');
    th.scope = 'col';
    if (k === 'links') {
      th.textContent = l;
      tr.append(th);
      continue;
    }
    const same = k === state.sortTable.key,
      btn = node('button', '', l + (same ? state.sortTable.dir === 1 ? ' ↑' : ' ↓' : ''));
    th.setAttribute('aria-sort', same ? state.sortTable.dir === 1 ? 'ascending' : 'descending' : 'none');
    btn.onclick = () => {
      state.sortTable = {
        key: k,
        dir: same ? -state.sortTable.dir : 1
      };
      renderTable();
    };
    th.append(btn);
    tr.append(th);
  }
  $('tableHead').replaceChildren(tr);
  const records = state.filtered.map(b => {
    const r = node('tr'),
      tt = regType(b),
      type = node('td'),
      links = node('td'),
      go = node('button', 'jump', 'V' + b.week.split('-W')[1]);
    const info = regCourses(b).map(c => c.name).join(' / ');
    go.setAttribute('aria-label', 'Öppna ' + b.week);
    go.onclick = () => jumpWeek(b.week);
    links.append(go);
    const link = notionLink(b.url, ' Notion');
    if (link) links.append(link);
    type.append(node('span', 'rowKind t-' + tt, regTypes[tt]));
    r.append(node('td', '', b.date), node('td', '', regTime(b) || '—'), type, node('td', '', (b.done ? '✓ ' : '') + b.title), node('td', '', info || '—'), node('td', '', b.lessonId || '—'), links);
    return r;
  });
  $('tableBody').replaceChildren(...records);
  renderCards(state.filtered);
  const mobileValue = state.sortTable.key + ':' + state.sortTable.dir;
  $('mobileSort').value = Array.from($('mobileSort').options).some(o => o.value === mobileValue) ? mobileValue : '';
  $('rowCount').textContent = state.filtered.length + ' av ' + state.whole.length + ' rader';
  const eligible = exportSelection();
  syncTableMenu(eligible.length > 0);
  $('exportHint').hidden = !!eligible.length;
}
const typeChecks = new Map();
function syncTypes() {
  const names = Object.entries(regTypes).filter(([k]) => state.chosenTypes.has(k)).map(([, v]) => v);
  const value = names.length ? names.join(', ') : 'Alla typer';
  $('typeSelected').textContent = value;
  $('typeToggle').title = value;
  for (const [k, box] of typeChecks) box.checked = k ? state.chosenTypes.has(k) : !state.chosenTypes.size;
}
function setupTypes() {
  for (const [k, title] of [['', 'Alla typer'], ...Object.entries(regTypes)]) {
    const label = node('label'),
      box = node('input');
    box.type = 'checkbox';
    box.value = k;
    box.onchange = () => {
      if (!k) state.chosenTypes.clear();else if (box.checked) state.chosenTypes.add(k);else state.chosenTypes.delete(k);
      syncTypes();
      renderTable();
    };
    typeChecks.set(k, box);
    label.append(box, node('span', '', title));
    $('typeOptions').append(label);
  }
  $('tableType').addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      $('tableType').open = false;
      $('typeToggle').focus();
    }
  });
  syncTypes();
}
let callbacks;
function initCalendar(handlers) {
  callbacks = handlers;
  $('mobileSort').onchange = () => {
    const [key, direction] = $('mobileSort').value.split(':');
    if (!['date', 'time', 'title', 'course', 'type', 'lessonId'].includes(key)) return;
    state.sortTable = {
      key,
      dir: direction === '-1' ? -1 : 1
    };
    renderTable();
  };
  setupTypes();
  for (const id of ['tableCourse', 'tableSearch', 'tableFrom', 'tableTo']) $(id).addEventListener('input', renderTable);
  $('clearFilter').onclick = clearTableFilters;
}

export function clearTableFilters() {
  for (const id of ['tableCourse', 'tableSearch', 'tableFrom', 'tableTo']) $(id).value = '';
  state.chosenTypes.clear();
  syncTypes();
  renderTable();
}

export { buildFilters, initCalendar, loadTable, renderTable, resetTable };
