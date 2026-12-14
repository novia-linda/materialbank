import { dateTimeKey, regCourses, regTime, regType } from './courses.js';
import { dateLabel, dayMs, iso } from './core/dates.js';
import { checkGradeCounts, gradeValue, updateGradePlan } from './core/grading.js';
import { $, lock, node, option, status } from './ui.js';
import { state } from './state.js';
import { assertPrivate, explain, github, read, readTodo, urlOf, valid, weekPath } from './storage.js';
import { bytes, commitFiles, repo, shaOK, taskPath } from './core/github.js';
import { goldSnapshot } from './gold.js';
import { render } from './week.js';
import { syncView } from './view.js';

let gradeEdit = null;
const gradeFields = {
  group: 'gradeGroup',
  submitted: 'gradeSubmitted',
  marked: 'gradeMarked',
  estimate: 'gradeEstimate',
  note: 'gradeNote',
  done: 'gradeDone',
  planDate: 'gradePlanDate',
  planTime: 'gradePlanTime'
};
const gradeNumbers = new Set(['group', 'submitted', 'marked', 'estimate']);
function gradeKind(b) {
  const t = regType(b);
  if (t === 'deadline') return t;
  // Peppi also labels the feedback/review session as Examination; that session is not work to grade.
  if (t === 'exam' && !/(?:tent(?:a|amen|amens)?[\s-]*)?(?:genomgång|förberedelse)|\b(?:exam[\s-]*review|exam[\s-]*prep(?:aration)?)\b/iu.test(b.title)) return t;
  return '';
}
function gradeStamp(b) {
  return dateLabel(b.date) + b.date.slice(0, 4) + (regTime(b) ? ' · ' + regTime(b) : '');
}
function gradeProgress(b) {
  if (b.done) return {
    value: 100,
    text: '✓ Färdigrättad'
  };
  const estimate = gradeValue(b, 'estimate'),
    n = gradeValue(b, 'marked'),
    total = gradeValue(b, 'submitted');
  if (estimate !== null) return {
    value: estimate,
    text: 'Ca ' + estimate + ' % · öppen'
  };
  if (n !== null && total > 0) {
    const value = Math.min(100, Math.round(n / total * 100));
    return {
      value,
      text: value + ' % · ' + n + '/' + total + ' rättade'
    };
  }
  return {
    value: 0,
    text: n === null ? 'Ingen rättning registrerad' : n + ' rättade'
  };
}
function buildGradeCourses() {
  const field = $('gradeCourse'),
    prev = field.value,
    found = new Map();
  for (const b of state.whole) if (gradeKind(b)) for (const {
    code,
    name
  } of regCourses(b)) if (!found.has(code) || found.get(code) === code) found.set(code, name);
  field.replaceChildren(option('', 'Alla kurser'), ...[...found].sort((a, b) => a[1].localeCompare(b[1], 'sv')).map(([code, name]) => option(code, name)), option('_', 'Utan kurs'));
  field.value = prev === '_' || found.has(prev) ? prev : '';
}
const localGradeTime = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Helsinki',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23'
});
const gradeFilterIds = ['gradeCourse', 'gradeWhen', 'gradeKind', 'gradeFilter'];
export function clearGradeFilters() {
  for (const id of gradeFilterIds) $(id).value = '';
  renderGrades();
}
let renderGradeMenu;
export function attachGradeMenu(render) {
  renderGradeMenu = render;
  render();
}
function renderGrades() {
  renderGradeMenu?.();
  const list = $('gradeResults');
  list.replaceChildren();
  if (!state.token || !state.loadedTable) {
    $('gradeCount').textContent = '';
    return;
  }
  const dateFilter = $('gradeWhen').value,
    statusFilter = $('gradeFilter').value,
    kindFilter = $('gradeKind').value,
    course = $('gradeCourse').value;
  const now = Object.fromEntries(localGradeTime.formatToParts(new Date()).map(p => [p.type, p.value]));
  const date = now.year + '-' + now.month + '-' + now.day,
    time = now.hour + ':' + now.minute;
  const upcoming = ['next', 'fortnight', 'month'].includes(dateFilter);
  const today = new Date(date + 'T00:00:00Z');
  const nextYear = today.getUTCFullYear(),
    nextMonth = today.getUTCMonth() + 1;
  const lastDay = new Date(Date.UTC(nextYear, nextMonth + 1, 0)).getUTCDate();
  const limit = dateFilter === 'fortnight' ? iso(new Date(+today + 14 * dayMs)) : dateFilter === 'month' ? iso(new Date(Date.UTC(nextYear, nextMonth, Math.min(today.getUTCDate(), lastDay)))) : '';
  const items = state.whole.filter(b => {
    const kind = gradeKind(b);
    if (!kind || kindFilter && kind !== kindFilter) return false;
    const cs = regCourses(b);
    if (course === '_' ? cs.length > 0 : course && !cs.some(c => c.code === course)) return false;
    if (statusFilter === 'open' && b.done || statusFilter === 'done' && !b.done) return false;
    const due = kind === 'exam' ? b.end || b.start : b.dueTime || b.start;
    const past = b.date < date || b.date === date && /^\d{2}:\d{2}$/.test(due || '') && due <= time;
    return !dateFilter || (dateFilter === 'past' ? past : !past && (!limit || b.date <= limit));
  }).sort((a, b) => (upcoming ? 1 : -1) * dateTimeKey(a).localeCompare(dateTimeKey(b)) || a.title.localeCompare(b.title, 'sv'));
  $('gradeCount').textContent = items.length === 1 ? '1 träff' : items.length + ' träffar';
  if (!items.length) {
    list.append(node('p', 'muted', 'Inga inlämningar eller tentor matchar filtren.'));
    return;
  }
  for (const b of items) {
    const card = node('article', 'gradeCard'),
      btn = node('button'),
      name = node('span', 'gradeName'),
      progress = node('span', 'gradeProgress'),
      bar = node('progress', 'gradeTrack');
    const courseName = [...new Set(regCourses(b).map(c => c.name))].filter(c => !b.title.startsWith(c + ' ·'));
    name.append(node('strong', '', b.title), node('small', '', [gradeKind(b) === 'exam' ? 'Tent' : 'Inlämning', gradeStamp(b), ...courseName].join(' · ')));
    const plan = gradeValue(b, 'planDate'),
      time = gradeValue(b, 'planTime');
    if (plan) name.append(node('small', 'gradePlanBadge', 'Rättning planerad ' + dateLabel(plan) + plan.slice(0, 4) + (time ? ' kl. ' + time : '')));
    const p = gradeProgress(b);
    bar.max = 100;
    bar.value = p.value;
    bar.setAttribute('aria-hidden', 'true');
    progress.append(bar, node('small', '', p.text));
    btn.type = 'button';
    btn.append(name, progress);
    btn.onclick = () => openGrade(b);
    card.append(btn);
    list.append(card);
  }
}
function openGrade(b) {
  if (!state.token || state.busy) return;
  gradeEdit = {
    id: b.id,
    week: b.week,
    base: Object.fromEntries(Object.keys(gradeFields).map(k => [k, gradeValue(b, k)]))
  };
  for (const [k, id] of Object.entries(gradeFields)) {
    if (k === 'done') $(id).checked = gradeEdit.base[k];else $(id).value = gradeEdit.base[k] ?? '';
  }
  $('gradeDialogTitle').textContent = b.title;
  $('gradeDate').textContent = gradeStamp(b);
  syncGradePlanForm();
  $('gradeMessage').textContent = '';
  $('gradeDialog').showModal();
}
function syncGradePlanForm() {
  $('gradePlanClear').hidden = !$('gradePlanDate').value && !$('gradePlanTime').value;
}
function gradeFormValues() {
  return Object.fromEntries(Object.entries(gradeFields).map(([k, id]) => [k, k === 'done' ? $(id).checked : gradeNumbers.has(k) ? $(id).value === '' ? null : Number($(id).value) : $(id).value.trim()]));
}
function gradeChanges() {
  const form = gradeFormValues();
  return Object.fromEntries(Object.entries(form).filter(([k, v]) => v !== gradeEdit.base[k]));
}
function closeGrade() {
  if (!state.busy && (!gradeEdit || !Object.keys(gradeChanges()).length || confirm('Stäng utan att spara ändringarna?'))) $('gradeDialog').close();
}
let callbacks;
function initGrading(handlers) {
  callbacks = handlers;
  $('gradePlanDate').addEventListener('input', () => {
    if (!$('gradePlanDate').value) $('gradePlanTime').value = '';
    syncGradePlanForm();
  });
  $('gradePlanTime').addEventListener('input', syncGradePlanForm);
  $('gradePlanClear').onclick = () => {
    $('gradePlanDate').value = '';
    $('gradePlanTime').value = '';
    syncGradePlanForm();
    $('gradePlanDate').focus();
  };
  $('gradeClose').onclick = closeGrade;
  $('gradeDialog').addEventListener('cancel', e => {
    e.preventDefault();
    closeGrade();
  });
  $('gradeDialog').addEventListener('close', () => {
    gradeEdit = null;
    $('gradeNote').value = '';
    $('gradeDialogTitle').textContent = '';
    $('gradeDate').textContent = '';
    $('gradeMessage').textContent = '';
  });
  for (const id of gradeFilterIds) $(id).addEventListener('change', renderGrades);
  $('gradeForm').addEventListener('submit', async e => {
    e.preventDefault();
    if (state.busy || !state.token || !gradeEdit) return;
    const patch = gradeChanges();
    if (!Object.keys(patch).length) {
      $('gradeDialog').close();
      return;
    }
    const err = checkGradeCounts(gradeFormValues());
    if (err) {
      $('gradeMessage').textContent = err;
      return;
    }
    const {
      id,
      week,
      base
    } = gradeEdit;
    const syncGold = Object.hasOwn(patch, 'planDate') || Object.hasOwn(patch, 'planTime');
    if (syncGold) Object.assign(patch, {
      planDate: $('gradePlanDate').value,
      planTime: $('gradePlanTime').value
    });
    lock(true);
    $('gradeMessage').textContent = 'Sparar …';
    try {
      await assertPrivate();
      for (let i = 0; i < 3; i++) {
        let parent, treeBase, oldTodo, newTodo, latest;
        if (syncGold) {
          const ref = await github(repo + '/git/ref/heads/main');
          parent = ref.object?.sha;
          if (!shaOK(parent)) throw Error('Kunde inte fastställa den privata huvudgrenen.');
          const [commit, w, t] = await Promise.all([github(repo + '/git/commits/' + parent), read(week, parent), readTodo(parent)]);
          treeBase = commit.tree?.sha;
          latest = w;
          oldTodo = t.doc;
          if (!shaOK(treeBase)) throw Error('Kunde inte läsa den privata huvudgrenen.');
        } else latest = await read(week);
        const b = latest.doc.blocks.find(row => row.id === id);
        if (!b || !gradeKind(b)) throw Error('Posten finns inte längre på samma plats. Hämta om rättningslistan.');
        for (const [k, v] of Object.entries(patch)) {
          const remote = gradeValue(b, k);
          if (remote !== base[k] && remote !== v) throw Error('Samma fält har ändrats på en annan enhet. Dina ändringar finns kvar här. Hämta senaste versionen innan du försöker igen.');
        }
        const merged = Object.fromEntries(Object.keys(gradeFields).map(k => [k, Object.hasOwn(patch, k) ? patch[k] : gradeValue(b, k)]));
        const error = checkGradeCounts(merged);
        if (error) throw Error(error + ' Kontrollera senaste versionen.');
        for (const [k, v] of Object.entries(patch)) {
          if (k === 'done') {
            b.done = v;
            continue;
          }
          b.grading = {
            ...b.grading,
            [k]: v
          };
        }
        if (syncGold) newTodo = updateGradePlan(b, oldTodo);
        valid(latest.doc, week);
        try {
          if (syncGold) {
            await commitFiles(state.token, parent, treeBase, [[weekPath(week), latest.doc], [taskPath, newTodo]], 'Planera rättning och uppdatera Guldstigen');
          } else await github(urlOf(week), 'PUT', {
            message: 'Uppdatera rättning ' + week,
            branch: 'main',
            sha: latest.sha,
            content: bytes(JSON.stringify(latest.doc, null, 2) + '\n')
          });
        } catch (x) {
          if (i < 2 && [409, 422].includes(x.code)) {
            if (syncGold ? (await github(repo + '/git/ref/heads/main')).object?.sha !== parent : (await read(week)).sha !== latest.sha) continue;
          }
          throw x;
        }
        if (newTodo) {
          state.todoPending++;
          state.todoDoc = newTodo;
          state.todoError = '';
          goldSnapshot();
        }
        state.whole = [...state.whole.filter(row => row.week !== week), ...latest.doc.blocks.filter(row => row.category !== 'buffer').map(row => ({
          ...row,
          week
        }))];
        if (state.current === week) {
          state.data = latest.doc;
          render();
        }
        callbacks.buildFilters();
        callbacks.renderTable();
        buildGradeCourses();
        renderGrades();
        $('gradeDialog').close();
        status(syncGold ? patch.planDate ? 'Rättningen är planerad och syns på Guldstigen.' : 'Planerad rättning togs bort från Guldstigen.' : 'Rättningen är sparad i privata GitHub.');
        return;
      }
    } catch (x) {
      $('gradeMessage').textContent = explain(x, 'save');
    } finally {
      lock(false);
      syncView();
    }
  });
}

export { buildGradeCourses, initGrading, renderGrades };
