import { $, lock, node, status, weekdays } from './ui.js';
import { state } from './state.js';
import { assertPrivate, explain, readTodo } from './storage.js';
import { syncView } from './view.js';
import { dateLabel, dateRange, parseWeek, validPlanDate } from './core/dates.js';
import { saveTasks } from './core/github.js';
import { planChange } from './core/tasks.js';

const todoChannel = 'guldstigen-v1';
function goldPost(type, fields = {}) {
  $('goldFrame').contentWindow?.postMessage({
    channel: todoChannel,
    type,
    ...fields
  }, location.origin);
}
function goldSnapshot() {
  if ($('goldFrame').dataset.ready !== '1') return;
  const doc = state.todoDoc ? {
    version: 1,
    tasks: state.todoDoc.tasks.map(({
      id,
      date,
      title,
      materialLinks,
      done
    }) => ({
      id,
      date,
      title,
      materialLinks,
      done: !!done
    })),
    plannedTasks: (state.todoDoc.plannedTasks || []).map(({
      id,
      scope,
      date,
      title,
      materialLinks,
      done
    }) => ({
      id,
      scope,
      date,
      title,
      materialLinks,
      done: !!done
    }))
  } : null;
  goldPost('snapshot', {
    planning: true,
    connected: !!state.token,
    doc,
    error: state.todoError,
    date: state.goldDate,
    list: !!state.goldDate
  });
  state.goldDate = null;
}
function resetTodo() {
  state.todoPending++;
  state.todoDoc = null;
  state.todoError = '';
  paintTodo();
  goldSnapshot();
}
async function refreshTodo(verified = false) {
  if (!state.token || state.todoBusy) return;
  const key = state.token,
    req = ++state.todoPending;
  try {
    if (!verified) await assertPrivate();
    const x = await readTodo();
    if (req !== state.todoPending || key !== state.token) return;
    state.todoDoc = x.doc;
    state.todoError = '';
  } catch (e) {
    if (req !== state.todoPending || key !== state.token) return;
    state.todoDoc = null;
    state.todoError = e.code === 404 ? 'Att göra-listan gick inte att hitta i privata GitHub.' : explain(e, 'read');
  }
  paintTodo();
  goldSnapshot();
}
async function loadGold() {
  if (!state.token) return;
  lock(true);
  status('');
  try {
    await assertPrivate();
    $('connect').hidden = true;
    $('connected').hidden = false;
    $('githubDot').classList.add('on');
    $('githubOpen').setAttribute('aria-label', 'GitHub anslutet, hantera anslutning');
    if ($('githubDialog').open) $('githubDialog').close();
    goldSnapshot();
    await refreshTodo(true);
  } catch (e) {
    state.token = '';
    callbacks.connected(false);
    status(explain(e, 'access'), true);
  } finally {
    lock(false);
    syncView();
  }
}
function openTodo(day) {
  if (state.busy) return;
  state.mode = 'gold';
  state.goldDate = day;
  syncView();
  status('');
  if ($('goldFrame').dataset.ready === '1') {
    goldSnapshot();
    void refreshTodo();
  }
}
let quickDate = null;
function openQuickTodo(day) {
  if (!state.todoDoc || state.busy || !validPlanDate(day)) return;
  quickDate = day;
  const d = new Date(day + 'T12:00:00Z');
  $('quickTodoDate').textContent = weekdays[(d.getUTCDay() + 6) % 7] + ' ' + dateLabel(day) + ' · Syns även i Guldstigen';
  $('quickTodoText').value = '';
  $('quickTodoMessage').textContent = '';
  $('quickTodo').showModal();
  $('quickTodoText').focus();
}
function fillTodo(slot, day) {
  slot.replaceChildren();
  slot.classList.toggle('todoSlot', !!state.todoDoc);
  slot.onclick = null;
  if (!state.todoDoc) return;
  const items = state.todoDoc.tasks.filter(x => x.date === day);
  slot.classList.toggle('isEmpty', !items.length);
  slot.onclick = e => {
    if (!e.target.closest('label,button,input')) openQuickTodo(day);
  };
  if (items.length && slot.classList.contains('todoDay')) slot.append(node('strong', 'todoHeading', 'Att göra' + (items.length ? ' · ' + items.filter(x => x.done).length + '/' + items.length : '')));
  for (const t of items) {
    const label = node('label', 'todoTask'),
      box = node('input');
    box.type = 'checkbox';
    box.dataset.taskId = t.id;
    box.checked = !!t.done;
    box.disabled = state.todoBusy;
    box.addEventListener('change', async () => {
      const want = box.checked;
      box.checked = !!t.done;
      try {
        await changeTodo({
          operation: 'done',
          taskId: t.id,
          date: day,
          done: want
        });
        status(want ? 'Uppgiften är klar.' : 'Uppgiften är öppen igen.');
      } catch (e) {
        status(e.message, true);
        return;
      }
      if (want) document.dispatchEvent(new CustomEvent('week-task-completed', { detail: t.id }));
    });
    label.append(box, node('span', '', t.title));
    slot.append(label);
  }
  const actions = node('div', 'todoActions'),
    plus = node('button', 'todoLink todoAdd', '＋');
  plus.type = 'button';
  plus.dataset.day = day;
  plus.setAttribute('aria-label', 'Lägg till uppgift den ' + dateLabel(day));
  plus.disabled = state.todoBusy;
  plus.onclick = () => openQuickTodo(day);
  actions.append(plus);
  if (items.length) {
    const link = node('button', 'todoLink', 'Öppna listan');
    link.type = 'button';
    link.setAttribute('aria-label', 'Att göra den ' + dateLabel(day));
    link.onclick = () => openTodo(day);
    actions.append(link);
  }
  slot.append(actions);
}
function paintTodo() {
  $('goldSync').textContent = state.todoError;
  if ($('detail').open && state.active) callbacks.paintAttached(state.data?.blocks.find(b => b.id === state.active.id));
  for (const slot of document.querySelectorAll('[data-todo-date]')) fillTodo(slot, slot.dataset.todoDate);
  for (const slot of document.querySelectorAll('[data-todo-rail],.todoCell')) slot.hidden = !state.todoDoc;
  const box = $('todoOnly');
  box.hidden = state.mode !== 'week' || !!state.data || !state.todoDoc;
  if (box.hidden) {
    box.replaceChildren();
    return;
  }
  const p = parseWeek(state.current);
  if (!p) return;
  const wrap = node('div', 'todoEmpty');
  wrap.append(node('h2', '', 'Att göra · ' + state.current));
  dateRange(p).forEach((day, i) => {
    const item = node('div', 'todoDay');
    item.append(node('strong', '', weekdays[i] + ' ' + dateLabel(day)));
    const inner = node('div', 'todoDay todoOnlyInner');
    fillTodo(inner, day);
    item.append(inner);
    wrap.append(item);
  });
  box.replaceChildren(wrap);
}
async function changeTodo(m) {
  if (!state.token || !state.todoDoc || state.todoBusy || state.busy) throw Error('Anslut till GitHub eller vänta tills den pågående uppdateringen är klar.');
  state.todoBusy = true;
  state.todoPending++;
  lock(true);
  paintTodo();
  try {
    return await saveTasks(state.token, doc => planChange(doc, m), doc => {
      state.todoDoc = doc;
    });
  } catch (e) {
    throw Error(explain(e, 'save'));
  } finally {
    state.todoBusy = false;
    lock(false);
    paintTodo();
    goldSnapshot();
  }
}
let callbacks;
function initGold(handlers) {
  callbacks = handlers;
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && state.token && !state.busy) void refreshTodo();
  });
  $('quickTodoClose').onclick = () => {
    if (!state.busy) $('quickTodo').close();
  };
  $('quickTodo').addEventListener('cancel', e => {
    if (state.busy) e.preventDefault();
  });
  $('quickTodo').addEventListener('close', () => {
    quickDate = null;
    $('quickTodoText').value = '';
    $('quickTodoMessage').textContent = '';
  });
  $('quickTodoForm').addEventListener('submit', async e => {
    e.preventDefault();
    if (!quickDate || state.busy) return;
    const date = quickDate,
      title = $('quickTodoText').value.trim();
    if (!title) {
      $('quickTodoText').focus();
      return;
    }
    $('quickTodoMessage').textContent = 'Sparar …';
    try {
      await changeTodo({
        operation: 'add',
        taskId: crypto.randomUUID(),
        date,
        title
      });
      $('quickTodo').close();
      status('Uppgiften lades till i kalendern och Guldstigen.');
      for (const b of document.querySelectorAll('.todoAdd')) if (b.dataset.day === date && b.getClientRects().length) {
        b.focus({
          preventScroll: true
        });
        break;
      }
    } catch (err) {
      $('quickTodoMessage').textContent = err.message;
    }
  });
  window.addEventListener('message', async e => {
    const f = $('goldFrame'),
      m = e.data;
    if (e.origin !== location.origin || e.source !== f.contentWindow || m?.channel !== todoChannel) return;
    if (m.type === 'ready') {
      f.dataset.ready = '1';
      goldSnapshot();
    }
    if (m.type === 'height' && Number.isFinite(m.height) && m.height > 100 && m.height < 300000) f.style.height = Math.ceil(m.height) + 'px';
    if (m.type === 'change' && Number.isSafeInteger(m.id)) {
      try {
        if (state.mode !== 'gold') throw Error('Öppna Guldstigen för att ändra den här listan.');
        const value = await changeTodo(m);
        goldPost('result', {
          id: m.id,
          value
        });
      } catch (e) {
        goldPost('result', {
          id: m.id,
          error: e.message
        });
      }
    }
  });
}

export { changeTodo, goldSnapshot, initGold, loadGold, paintTodo, refreshTodo, resetTodo };
