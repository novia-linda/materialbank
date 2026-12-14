import { initGoldMenu } from './mobile-gold.js';
import { assertPlan, planChange } from '../veckoplanering/core/tasks.js';
import { localDate as today, validPlanDate } from '../veckoplanering/core/dates.js';
import { retrieve, saveTasks, verifyPrivate } from '../veckoplanering/core/github.js';
import { $ } from './dom.js';
import { readStored, storeLocal } from './storage.js';
import { asDate, shifts, weekText, periodDate, targetLabel } from './calendar.js';
import { position, drawMap } from './map.js';
import { initAudio } from './audio.js';
import { initRewards } from './rewards.js';
import { initCapture } from './capture.js';
import { initMove } from './move.js';
import { initTasks } from './tasks.js';
import { connectBridge } from './bridge.js';

const ui = {
  day: $('day'),
  open: $('github'),
  dlg: $('connect'),
  key: $('pat'),
  form: $('connect-form'),
  link: $('connect-btn'),
  notice: $('connection-status'),
  disconnect: $('disconnect'),
  refresh: $('refresh'),
  status: $('inline-status'),
  audio: $('audio'),
  avatar: $('avatar'),
  land: $('land'),
  pins: $('pins'),
  tasks: $('tasks'),
  action: $('complete'),
  add: $('add-btn'),
  draft: $('new-task')
};
const demoStorage = 'guldstigen-live-fallback-v1';
const params = new URLSearchParams(location.search),
  embedded = params.get('embed') === '1' && parent !== window;
let listMode = params.get('list') === '1',
  sourceError = '',
  bridgeConnected = false;
if (embedded) document.documentElement.classList.add('embedded');
let scope = 'day',
  cursor = today(),
  bridgePlanning = false;
let date = today(),
  selected = null,
  page = 0,
  remote = null,
  secret = '',
  busy = false,
  demoSaved = true;
const newId = () => globalThis.crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
const validate = assertPlan;
function example() {
  return {
    version: 1,
    tasks: ['Skriv ner en idé', 'Ta en mikropaus', 'Avsluta en liten uppgift'].map((title, i) => ({
      id: 'demo-' + i,
      date: today(),
      title,
      done: false
    }))
  };
}
let demo;
try {
  const data = readStored(demoStorage);
  demo = data ? validate(JSON.parse(data)) : example();
} catch {
  demo = example();
}
function notice(value, error = false) {
  ui.status.textContent = value;
  ui.status.classList.toggle('error', error);
}
function setBusy(value) {
  busy = value;
  for (const box of ui.tasks.querySelectorAll('input')) box.disabled = value;
  ui.link.disabled = value;
  ui.refresh.disabled = value;
  ui.disconnect.disabled = value;
  $('close').disabled = value;
  ui.action.disabled = value;
  ui.add.disabled = value;
  ui.open.disabled = value;
}
const currentDoc = () => remote || (embedded && bridgeConnected ? {
  tasks: []
} : demo);
const here = () => ({
  scope,
  date: scope === 'day' ? date : periodDate(scope, cursor)
});
const view = () => {
  const p = here(),
    d = currentDoc();
  return p.scope === 'day' ? d.tasks.filter(t => t.date === p.date) : (d.plannedTasks || []).filter(t => t.scope === p.scope && t.date === p.date);
};
function changeScope(next) {
  if (scope === 'day') cursor = date;
  scope = next;
  if (next === 'day') date = cursor;
  selected = null;
  page = 0;
  notice('');
  render();
}
function periodPick(d) {
  if (!validPlanDate(d)) return;
  cursor = d;
  selected = null;
  page = 0;
  notice('');
  render();
}
function planningPeriod() {
  return scope === 'week' || scope === 'month';
}
function canShift(delta) {
  if (scope === 'undated') return false;
  return validPlanDate(planningPeriod() ? stepPeriod(delta) : shifts(date, delta));
}
function shiftPeriod(delta) {
  periodPick(stepPeriod(delta));
}
function shiftDay(delta) {
  switchDate(shifts(date, delta));
}
function goToday() {
  switchDate(today());
}
function stepPeriod(delta) {
  const d = here().date;
  if (scope === 'week') return shifts(d, 7 * delta);
  const t = asDate(d);
  t.setUTCMonth(t.getUTCMonth() + delta);
  return t.toISOString().slice(0, 10);
}
function syncPeriod() {
  const planning = planningPeriod(),
    p = here();
  $('undated').setAttribute('aria-pressed', String(scope === 'undated'));
  $('day-nav').hidden = planning;
  $('period-nav').hidden = !planning;
  $('display-modes').hidden = scope !== 'day';
  for (const s of ['day', 'week', 'month']) $('scope-' + s).setAttribute('aria-pressed', String(scope === s));
  if (!planning) return;
  const field = $('period-pick'),
    kind = scope === 'month' ? 'month' : 'date';
  if (field.type !== kind) field.type = kind;
  field.value = kind === 'month' ? p.date.slice(0, 7) : p.date;
  field.placeholder = kind === 'month' ? 'ÅÅÅÅ-MM' : '';
  field.min = kind === 'month' ? '2000-01' : '2000-01-01';
  field.max = kind === 'month' ? '2099-12' : '2099-12-31';
  field.setAttribute('aria-label', kind === 'month' ? 'Välj månad' : 'Välj ett datum i veckan');
  $('period-prev').disabled = !canShift(-1);
  $('period-next').disabled = !canShift(1);
}
async function perform(op, fields) {
  return embedded && bridgeConnected ? request(op, fields) : change(d => planChange(d, {
    operation: op,
    ...fields
  }));
}
for (const s of ['day', 'week', 'month']) $('scope-' + s).onclick = () => changeScope(s);
$('period-pick').onchange = () => {
  const val = $('period-pick').value;
  periodPick(scope === 'month' ? val + '-01' : val);
};
$('period-prev').onclick = () => shiftPeriod(-1);
$('period-next').onclick = () => shiftPeriod(1);
$('period-now').onclick = () => periodPick(today());

const { playChime, unlockSound, toggleSound, soundLabel } = initAudio(ui.audio);
const { animateHop, celebrate } = initRewards(ui, playChime);
const actions = { here, isBusy: () => busy, setBusy, perform, render, notice };
const moveButton = initMove({
  ...actions, allowMove: () => !embedded || !bridgeConnected || bridgePlanning
});
const { drawTasks, keepEditor } = initTasks(ui.tasks, { ...actions, moveButton, saveDone });
const { drawCatch, toggleCatch, resetCapture } = initCapture({
  ...actions, currentDoc,
  loadingMessage: () => embedded && bridgeConnected && !remote
    ? sourceError || 'Hämtar uppgifter …' : ''
});

const updateGoldMenu = embedded ? initGoldMenu({
  today, goToday, changeScope, showList, toggleCatch, toggleSound, soundLabel,
  catchOpen: () => !$('catch-panel').hidden,
  shift: delta => planningPeriod() ? shiftPeriod(delta) : shiftDay(delta),
  pick: d => planningPeriod() ? periodPick(d) : switchDate(d)
}) : null;
function render() {
  drawCatch();
  const planning = scope !== 'day',
    plain = planning || listMode;
  syncPeriod();
  document.body.classList.toggle('list-mode', plain);
  $('map-panel').hidden = plain;
  $('show-list').setAttribute('aria-pressed', String(listMode));
  $('show-map').setAttribute('aria-pressed', String(!listMode));
  $('show-map').hidden = false;
  ui.audio.hidden = plain;
  const unavailable = embedded && bridgeConnected && (!remote || planning && !bridgePlanning);
  ui.add.disabled = busy || unavailable;
  ui.draft.disabled = unavailable;
  const list = view();
  const same = date === today(),
    done = list.filter(t => t.done).length,
    pageMax = Math.max(0, Math.ceil(list.length / position.length) - 1);
  page = Math.max(0, Math.min(page, pageMax));
  ui.day.value = date;
  $('weekday').textContent = ['sö', 'må', 'ti', 'on', 'to', 'fr', 'lö'][asDate(date).getUTCDay()];
  $('prev').disabled = !validPlanDate(shifts(date, -1));
  $('next').disabled = !validPlanDate(shifts(date, 1));
  updateGoldMenu?.({
    scope, date: scope === 'day' ? date : cursor, list: listMode,
    week: scope === 'week' ? weekText(here().date) : '',
    canPrev: canShift(-1), canNext: canShift(1)
  });
  $('date-label').textContent = targetLabel(here());
  $('page-title').textContent = scope === 'undated' ? 'Uppgifter utan datum' : planning ? 'Planera i ' + (scope === 'week' ? 'veckan' : 'månaden') : same ? 'Dagens äventyr' : 'Äventyr för dagen';
  $('quests-heading').textContent = scope === 'undated' ? 'Min lista' : planning ? scope === 'week' ? 'Veckans uppgifter' : 'Månadens uppgifter' : 'Dagens stopp';
  $('period-hint').hidden = !planning;
  $('period-hint').textContent = planning ? unavailable && !bridgePlanning ? 'Öppna en ny version av Veckovyn för att använda planeringen.' : 'Ingen dag är bokad. Flytta en uppgift till en dag när du vill ha den på kartan.' : '';
  $('coins').parentElement.hidden = planning;
  $('meter').hidden = planning;
  ui.add.form.querySelector('label').textContent = scope === 'undated' ? 'Lägg till en uppgift utan datum' : planning ? 'Lägg till en uppgift utan dag' : 'Lägg till ett stopp';
  ui.tasks.setAttribute('aria-label', planning ? 'Uppgifter för vald period' : 'Uppgifter för vald dag');
  const t = list.find(x => x.id === selected);
  if (!t) selected = null;
  $('coins').textContent = done;
  $('meter').max = list.length || 1;
  $('meter').value = done;
  $('progress-summary').textContent = planning ? list.length ? done + ' av ' + list.length + ' uppgifter klara' : scope === 'undated' ? 'Inga uppgifter utan datum ännu.' : 'Inga uppgifter för den här perioden.' : list.length ? done + ' av ' + list.length + ' stopp klara · ' + done * 10 + ' poäng' : 'Du bestämmer var stigen börjar.';
  drawMap(ui, { list, page, pageMax, plain, selected });
  drawTasks(list, plain, selected, unavailable);
  $('mode').textContent = remote ? 'Privat GitHub-lista' : bridgeConnected ? 'GitHub anslutet' : 'Demoläge';
  $('source').textContent = sourceError || (embedded && bridgeConnected && !remote ? 'Hämtar din privata lista …' : remote ? 'Din lista sparas i det privata GitHub-repot.' : demoSaved ? 'Låtsasuppgifter. Ändringar i demon stannar i den här webbläsaren.' : 'Demoändringar sparas bara tills du stänger sidan.');
  $('credential').hidden = !!remote;
  ui.key.required = !remote;
  ui.link.hidden = !!remote;
  ui.disconnect.hidden = !remote;
  ui.refresh.hidden = !remote;
}
function select(id, container) {
  const i = view().findIndex(t => t.id === id);
  if (i < 0) return;
  keepEditor(id);
  selected = id;
  page = Math.floor(i / position.length);
  render();
  animateHop();
  [...container.querySelectorAll('button')].find(b => b.dataset.id === id)?.focus({
    preventScroll: true
  });
}
for (const container of [ui.pins, ui.tasks]) container.addEventListener('click', e => {
  const b = e.target.closest('button[data-id]');
  if (b) select(b.dataset.id, container);
});
function switchDate(d) {
  if (!validPlanDate(d)) {
    ui.day.value = date;
    return;
  }
  scope = 'day';
  date = d;
  cursor = d;
  selected = null;
  page = 0;
  notice('');
  render();
}
function showList(enabled) {
  listMode = enabled;
  if (scope !== 'day') return changeScope('day');
  render();
}
$('show-map').onclick = () => showList(false);
$('show-list').onclick = () => showList(true);
ui.day.addEventListener('change', () => switchDate(ui.day.value));
$('prev').onclick = () => shiftDay(-1);
$('next').onclick = () => shiftDay(1);
$('today').onclick = goToday;
$('undated').onclick = () => changeScope('undated');
$('back-page').onclick = () => {
  page--;
  render();
};
$('next-page').onclick = () => {
  page++;
  render();
};
async function change(apply) {
  if (!remote) {
    const {
      data,
      value
    } = apply(demo);
    demo = validate(data);
    demoSaved = storeLocal(demoStorage, JSON.stringify(demo));
    return value;
  }
  return saveTasks(secret, apply, doc => {
    remote = doc;
  });
}
ui.add.form?.addEventListener('submit', async e => {
  e.preventDefault();
  if (busy) return;
  const title = ui.draft.value.trim(),
    target = here(),
    id = newId();
  if (!title) {
    ui.draft.focus();
    return;
  }
  setBusy(true);
  try {
    await perform('add', {
      taskId: id,
      ...target,
      title
    });
    if (target.scope === 'day' && scope === 'day' && target.date === date) {
      selected = id;
      page = Math.floor(view().findIndex(t => t.id === id) / position.length);
    }
    ui.draft.value = '';
    notice(target.scope === 'day' ? 'Ett nytt stopp på stigen.' : 'Uppgiften är sparad utan bestämd dag.');
  } catch (e) {
    notice(e.message, true);
  } finally {
    setBusy(false);
    render();
  }
});
ui.action.onclick = () => {
  const item = view().find(x => x.id === selected);
  if (item) saveDone(item, !item.done, false);
};
async function saveDone(item, desired, quiet) {
  if (busy) return;
  const target = here();
  if (desired && !quiet) unlockSound();
  setBusy(true);
  try {
    const value = await perform('done', {
      taskId: item.id,
      ...target,
      done: desired
    });
    render();
    if (value && desired) {
      const i = view().findIndex(t => t.id === item.id) - page * position.length;
      const point = !quiet && target.scope === 'day' && target.date === date ? position[i] : null;
      celebrate(item.id, point, embedded);
      notice(target.scope !== 'day' ? 'Uppgiften är klar.' : quiet ? 'Klart! Ett guldmynt i Guldstigen.' : 'Pling! Ett guldmynt och 10 poäng.');
    } else if (value) notice('Uppgiften är öppen igen.');else notice('Uppgiftens status var redan uppdaterad.');
  } catch (e) {
    notice(e.message, true);
  } finally {
    setBusy(false);
    render();
  }
}
ui.open.onclick = () => {
  ui.notice.textContent = '';
  ui.dlg.showModal();
};
$('close').onclick = () => {
  if (!busy) ui.dlg.close();
};
ui.dlg.addEventListener('cancel', e => {
  if (busy) e.preventDefault();
});
ui.dlg.addEventListener('close', () => {
  ui.key.value = '';
  ui.notice.textContent = '';
  ui.open.focus();
});
ui.form.addEventListener('submit', async e => {
  e.preventDefault();
  if (busy || remote) return;
  const key = ui.key.value.trim();
  if (!key) return;
  setBusy(true);
  ui.notice.textContent = 'Ansluter …';
  try {
    await verifyPrivate(key);
    const result = await retrieve(key);
    resetCapture();
    keepEditor(null);
    secret = key;
    remote = result.data;
    selected = null;
    page = 0;
    ui.draft.value = '';
    ui.key.value = '';
    notice('Din privata lista är ansluten.');
    setBusy(false);
    ui.dlg.close();
    render();
  } catch (e) {
    ui.notice.textContent = e.message;
  } finally {
    setBusy(false);
  }
});
ui.disconnect.onclick = () => {
  resetCapture();
  keepEditor(null);
  secret = '';
  remote = null;
  selected = null;
  page = 0;
  ui.draft.value = '';
  ui.dlg.close();
  notice('Tillbaka i demoläget.');
  render();
};
ui.refresh.onclick = async () => {
  if (!remote || busy) return;
  setBusy(true);
  ui.notice.textContent = 'Hämtar listan …';
  try {
    await verifyPrivate(secret);
    remote = (await retrieve(secret)).data;
    notice('Din lista är uppdaterad.');
    setBusy(false);
    ui.dlg.close();
    render();
  } catch (e) {
    ui.notice.textContent = e.message;
  } finally {
    setBusy(false);
  }
};

function applySnapshot(m) {
  if (bridgeConnected !== !!m.connected) {
    resetCapture();
    keepEditor(null);
    selected = null;
    page = 0;
    ui.draft.value = '';
    notice('');
  }
  bridgeConnected = !!m.connected;
  bridgePlanning = m.planning === true;
  sourceError = String(m.error || '');
  remote = m.doc ? validate(m.doc) : null;
  if (validPlanDate(m.date)) {
    scope = 'day';
    date = m.date;
    cursor = m.date;
    selected = null;
    page = 0;
  }
  if (m.list === true) listMode = true;
  render();
}
const request = embedded ? connectBridge(applySnapshot) : null;
render();
