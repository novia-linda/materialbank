import { initGoldMenu } from './mobile-gold.js';
import { sparkle } from '../veckoplanering/compact-ui.js';
import {linkIcon} from '../veckoplanering/material-icons.js';
import { assertPlan, planChange, targetOK } from '../veckoplanering/core/tasks.js';
import { validPlanDate, weekStart } from '../veckoplanering/core/dates.js';
import { retrieve, saveTasks, verifyPrivate } from '../veckoplanering/core/github.js';

const $ = id => document.getElementById(id),
  el = (tag, cls, value) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (value != null) n.textContent = value;
    return n;
  };
const goldVersionLabel = $('loaded-gold-version');
if (goldVersionLabel) goldVersionLabel.textContent = 'Guldstigen · v1.1.0';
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
const demoStorage = 'guldstigen-live-fallback-v1',
  audioStorage = 'guldstigen-sound-v1';
const fmtDate = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Helsinki',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
});
const fmtLabel = new Intl.DateTimeFormat('sv-FI', {
  timeZone: 'UTC',
  weekday: 'long',
  day: 'numeric',
  month: 'long'
});
const today = () => fmtDate.format(Date.now()),
  asDate = d => new Date(d + 'T12:00:00Z');
const shifts = (d, delta) => {
  const t = asDate(d);
  t.setUTCDate(t.getUTCDate() + delta);
  return t.toISOString().slice(0, 10);
};
const params = new URLSearchParams(location.search),
  embedded = params.get('embed') === '1' && parent !== window;
const channel = 'guldstigen-v1',
  pending = new Map();
let listMode = params.get('list') === '1',
  sourceError = '',
  bridgeConnected = false,
  seq = 0;
const post = (type, detail = {}) => parent.postMessage({
  channel,
  type,
  ...detail
}, location.origin);
function request(operation, fields) {
  return new Promise((resolve, reject) => {
    const id = ++seq,
      timer = setTimeout(() => {
        pending.delete(id);
        reject(Error('Inget svar från Veckovyn. Hämta listan igen innan du försöker på nytt.'));
      }, 85000);
    pending.set(id, {
      resolve,
      reject,
      timer
    });
    post('change', {
      id,
      operation,
      ...fields
    });
  });
}
if (embedded) document.documentElement.classList.add('embedded');
const position = [[.16, .82], [.32, .72], [.44, .58], [.60, .46], [.74, .35], [.87, .26]];
let scope = 'day',
  cursor = today(),
  moving = null,
  moveInvoker = null,
  bridgePlanning = false;
let date = today(),
  selected = null,
  page = 0,
  remote = null,
  secret = '',
  busy = false,
  sound = true,
  audioCtx = null,
  demoSaved = true;
const newId = () => globalThis.crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
function readStored(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function storeLocal(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}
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
sound = readStored(audioStorage) !== 'off';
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
const periodDate = (s, d) => s === 'undated' ? null : s === 'day' ? d : s === 'week' ? weekStart(d) : d.slice(0, 7) + '-01';
const here = () => ({
  scope,
  date: scope === 'day' ? date : periodDate(scope, cursor)
});
const view = () => {
  const p = here(),
    d = currentDoc();
  return p.scope === 'day' ? d.tasks.filter(t => t.date === p.date) : (d.plannedTasks || []).filter(t => t.scope === p.scope && t.date === p.date);
};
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
function stepPeriod(delta) {
  const d = here().date;
  if (scope === 'week') return shifts(d, 7 * delta);
  const t = asDate(d);
  t.setUTCMonth(t.getUTCMonth() + delta);
  return t.toISOString().slice(0, 10);
}
function inputTarget(kind, value) {
  const d = kind === 'month' ? value + '-01' : value;
  return {
    scope: kind,
    date: validPlanDate(d) ? periodDate(kind, d) : ''
  };
}
function syncPeriod() {
  const planning = scope === 'week' || scope === 'month',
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
  $('period-prev').disabled = !validPlanDate(stepPeriod(-1));
  $('period-next').disabled = !validPlanDate(stepPeriod(1));
}
function moveButton(item) {
  const b = el('button', 'btn quiet taskMove', 'Flytta');
  b.type = 'button';
  b.disabled = busy || embedded && bridgeConnected && !bridgePlanning;
  b.setAttribute('aria-label', 'Flytta ' + item.title);
  b.onclick = () => openMove(item, b);
  return b;
}
function placeMoveDialog() {
  const dialog = $('move');
  if (window.innerWidth > 600) return;
  function visibleBand(view) {
    const viewport = view.visualViewport;
    const top = viewport?.offsetTop ?? 0;
    const bottom = top + (viewport?.height ?? view.innerHeight);
    try {
      const frame = view.frameElement;
      if (!frame) return [top, bottom];
      const rect = frame.getBoundingClientRect();
      const scale = rect.height / (frame.offsetHeight || rect.height) || 1;
      const [parentTop, parentBottom] = visibleBand(view.parent);
      const frameTop = rect.top + frame.clientTop * scale;
      return [Math.max(top, (parentTop - frameTop) / scale),
        Math.min(bottom, (parentBottom - frameTop) / scale)];
    } catch { return [top, bottom]; }
  }
  const [top, bottom] = visibleBand(window);
  if (bottom - top < 160) return;
  Object.assign(dialog.style, {
    position: 'fixed', inset: 'auto 0 auto', top: `${Math.ceil(top + 10)}px`,
    margin: '0 auto', maxHeight: `${Math.floor(bottom - top - 20)}px`,
  });
}
function openMove(task, button) {
  moving = {
    task,
    from: here()
  };
  moveInvoker = button;
  $('move-task').textContent = task.title;
  $('move-scope').value = scope === 'undated' ? 'day' : scope;
  $('move-error').textContent = '';
  setMoveInput(moving.from.date || today());
  placeMoveDialog();$('move').showModal();
  
}
let pickerMonth = '';
const dotted = d => d.split('-').reverse().join('.');
function moveISO() {
  const raw = $('move-date').value.trim();
  if ($('move-date').type === 'month') return raw + '-01';
  return /^\d{2}\.\d{2}\.\d{4}$/.test(raw) ? raw.split('.').reverse().join('-') : '';
}
function showPicker(open) {
  $('move-calendar').hidden = !open;
  $('move-picker').setAttribute('aria-expanded', String(open));
  if (open) drawMonth();
}
function drawMonth() {
  const grid = $('move-grid'),
    chosen = moveISO();
  $('move-month').textContent = monthFmt.format(asDate(pickerMonth));
  grid.replaceChildren();
  $('move-prev').disabled = pickerMonth === '2000-01-01';
  $('move-next').disabled = pickerMonth === '2099-12-01';
  for (const name of ['Må', 'Ti', 'On', 'To', 'Fr', 'Lö', 'Sö']) grid.append(el('span', '', name));
  const offset = (asDate(pickerMonth).getUTCDay() + 6) % 7;
  for (let i = 0; i < offset; i++) grid.append(el('span'));
  for (let day = pickerMonth; day.slice(0, 7) === pickerMonth.slice(0, 7); day = shifts(day, 1)) {
    const d = day,
      button = el('button', 'btn', String(+d.slice(-2)));
    button.type = 'button';
    button.setAttribute('aria-label', fmtLabel.format(asDate(d)) + ' ' + d.slice(0, 4));
    button.setAttribute('aria-pressed', String(d === chosen));
    button.onclick = () => {
      setMoveInput(d);
      $('move-picker').focus();
    };
    grid.append(button);
  }
}
for (const [id, n] of [['move-prev', -1], ['move-next', 1]]) $(id).onclick = () => {
  const d = asDate(pickerMonth);
  d.setUTCMonth(d.getUTCMonth() + n);
  pickerMonth = d.toISOString().slice(0, 10);
  drawMonth();
};
$('move-picker').onclick = () => showPicker($('move-calendar').hidden);
function setMoveInput(d) {
  const kind = $('move-scope').value,
    f = $('move-date'),
    month = kind === 'month';
  const undated = kind === 'undated';
  f.required = !undated;
  f.parentElement.hidden = undated;
  $('move-date-label').hidden = undated;
  f.type = month ? 'month' : 'text';
  f.value = month ? d.slice(0, 7) : dotted(d);
  f.min = '2000-01';
  f.max = '2099-12';
  f.placeholder = month ? '' : 'dd.mm.yyyy';
  $('move-date-label').textContent = month ? 'Välj månad' : kind === 'week' ? 'Välj ett datum i veckan' : 'Välj datum';
  pickerMonth = d.slice(0, 7) + '-01';
  showPicker(false);
  $('move-picker').hidden = month;
  $('move-shortcuts').hidden = kind !== 'day';
  $('move-next-day').hidden = kind !== 'day';
  const offsets = $('move-offsets');
  offsets.replaceChildren();
  if (kind === 'day') {
    const base = today(), weekdays = ['Sön', 'Mån', 'Tis', 'Ons', 'Tors', 'Fre', 'Lör'];
    const bind = (button, n) => {
      const target = catchDate(String(n), base), label = fmtLabel.format(asDate(target));
      button.title = (n === 7 ? 'En kalendervecka' : 'Flytta till ' + label) + ' · ' + dotted(target);
      button.setAttribute('aria-label', n === 1 ? 'Flytta till nästa dag: ' + label : button.title);
      button.onclick = () => {
        if (busy) return;
        setMoveInput(target);
        $('move-form').requestSubmit();
      };
      return target;
    };
    bind($('move-next-day'), 1);
    for (let n = 2; n <= 4; n++) {
      const button = el('button', 'btn move-weekday', String(n));
      button.type = 'button';
      const target = bind(button, n);
      button.textContent = weekdays[asDate(target).getUTCDay()];
      offsets.append(button);
    }
  }
  if (kind === 'day') {
    const button = el('button', 'btn', '?');
    button.type = 'button';
    button.title = 'Flytta till Utan datum';
    button.setAttribute('aria-label', button.title);
    button.onclick = () => {
      if (busy) return;
      $('move-scope').value = 'undated';
      setMoveInput(today());
      $('move-form').requestSubmit();
    };
    offsets.append(button);
  }
  previewMove();
}
function moveTarget() {
  const d = moveISO(),
    kind = $('move-scope').value;
  return {
    scope: kind,
    date: kind === 'undated' ? null : validPlanDate(d) ? periodDate(kind, d) : ''
  };
}
function previewMove() {
  const to = moveTarget();
  $('move-label').textContent = targetOK(to) ? to.scope === 'day' || to.scope === 'undated' ? targetLabel(to) : targetLabel(to) + ' · utan bestämd dag' : '';
}
$('move-scope').onchange = () => {
  const d = moveISO();
  setMoveInput(validPlanDate(d) ? d : moving.from.date || today());
};
$('move-date').oninput = () => {
  const d = moveISO();
  if (validPlanDate(d)) {
    pickerMonth = d.slice(0, 7) + '-01';
    if (!$('move-calendar').hidden) drawMonth();
  }
  previewMove();
};
$('move-close').onclick = () => {
  if (!busy) $('move').close();
};
$('move').addEventListener('cancel', e => {
  if (busy) e.preventDefault();
});
$('move').addEventListener('close', () => {
  moving = null;
  (moveInvoker?.isConnected ? moveInvoker : $(scope === 'undated' ? 'undated' : 'scope-' + scope)).focus({
    preventScroll: true
  });
  moveInvoker = null;
});
async function perform(op, fields) {
  return embedded && bridgeConnected ? request(op, fields) : change(d => planChange(d, {
    operation: op,
    ...fields
  }));
}
$('move-form').onsubmit = async e => {
  e.preventDefault();
  if (!moving || busy) return;
  const to = moveTarget();
  if (!targetOK(to)) {
    $('move-error').textContent = 'Välj en giltig period eller skriv datumet som dd.mm.yyyy.';
    return;
  }
  const {
    task,
    from
  } = moving;
  setBusy(true);
  $('move-save').disabled = true;
  $('move-error').textContent = '';
  try {
    const changed = await perform('move', {
      taskId: task.id,
      ...from,
      target: to
    });
    $('move').close();
    notice(changed ? 'Flyttad till ' + targetLabel(to) + '.' : 'Uppgiften är redan där.');
  } catch (err) {
    $('move-error').textContent = err.message;
  } finally {
    setBusy(false);
    $('move-save').disabled = false;
    render();
  }
};
for (const s of ['day', 'week', 'month']) $('scope-' + s).onclick = () => changeScope(s);
$('period-pick').onchange = () => {
  const val = $('period-pick').value;
  periodPick(scope === 'month' ? val + '-01' : val);
};
$('period-prev').onclick = () => periodPick(stepPeriod(-1));
$('period-next').onclick = () => periodPick(stepPeriod(1));
$('period-now').onclick = () => periodPick(today());
function place(e, p) {
  e.style.setProperty('--x', p[0] * 100 + '%');
  e.style.setProperty('--y', p[1] * 100 + '%');
}
function animateHop() {
  ui.avatar.classList.remove('hop');
  void ui.avatar.offsetWidth;
  ui.avatar.classList.add('hop');
}
function reward(p) {
  animateHop();
  const float = el('div', 'floatCoin');
  float.setAttribute('aria-hidden', 'true');
  float.append(el('span', 'medal', '✦'));
  place(float, p || position[0]);
  ui.land.append(float);
  setTimeout(() => float.remove(), 1030);
  if (sound && audioCtx && audioCtx.state === 'running') {
    const start = audioCtx.currentTime;
    [[660, 0], [988, .07], [1320, .14]].forEach(([f, d]) => {
      const osc = audioCtx.createOscillator(),
        gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      gain.gain.setValueAtTime(.001, start + d);
      gain.gain.exponentialRampToValueAtTime(.09, start + d + .018);
      gain.gain.exponentialRampToValueAtTime(.001, start + d + .26);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(start + d);
      osc.stop(start + d + .28);
    });
  }
}
function unlockSound() {
  if (!sound) return;
  try {
    const C = window.AudioContext || window.webkitAudioContext;
    if (C) {
      audioCtx = audioCtx || new C();
      if (audioCtx.state !== 'running') audioCtx.resume().catch(() => {});
    }
  } catch {}
}
function updateSound() {
  ui.audio.setAttribute('aria-pressed', String(sound));
  ui.audio.textContent = sound ? '♪ Ljud på' : '♪ Ljud av';
}
let catchTab = 'late',
  lastCatch = null;
const drafts = new Map();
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
function drawCatch() {
  if ($('catch-panel').hidden) return;
  const rows = $('catch-rows'),
    doc = currentDoc(),
    now = today(),
    start = shifts(now, -14);
  $('catch-late').setAttribute('aria-pressed', String(catchTab === 'late'));
  $('catch-undated').setAttribute('aria-pressed', String(catchTab === 'undated'));
  $('catch-undo').hidden = !lastCatch;
  rows.replaceChildren();
  if (embedded && bridgeConnected && !remote) {
    rows.textContent = sourceError || 'Hämtar uppgifter …';
    return;
  }
  const items = [...doc.tasks, ...(doc.plannedTasks || [])].filter(t => !t.done && (catchTab === 'undated' ? t.scope === 'undated' : t.scope !== 'undated' && periodEnd(t) >= start && periodEnd(t) < now)).sort((a, b) => String(periodEnd(a)).localeCompare(String(periodEnd(b))));
  if (!items.length) {
    rows.textContent = catchTab === 'late' ? 'Inga ogjorda uppgifter från de senaste 14 dagarna.' : 'Inga uppgifter utan datum.';
    return;
  }
  for (const t of items) {
    const row = el('div', 'catchRow'),
      field = el('div', 'catchText'),
      input = el('input', 'text'),
      actions = el('div', 'catchActions');
    const from = {
        scope: t.scope || 'day',
        date: t.date
      },
      draft = drafts.get(t.id);
    input.maxLength = 140;
    input.value = draft?.value ?? t.title;
    input.setAttribute('aria-label', 'Redigera ' + t.title);
    input.oninput = () => drafts.set(t.id, {
      base: drafts.get(t.id)?.base ?? t.title,
      value: input.value
    });
    field.append(el('small', 'sub', from.scope === 'undated' ? 'Utan datum' : targetLabel(from)), input);
    row.append(field, actions);
    rows.append(row);
    const apply = async key => {
      if (busy) return;
      const title = input.value.trim();
      if (!title) {
        input.reportValidity();
        input.focus();
        return;
      }
      const op = key === 'save' ? 'rename' : key === '✓' ? 'done' : 'move';
      const target = key === '?' ? {
        scope: 'undated',
        date: null
      } : {
        scope: 'day',
        date: op === 'move' ? catchDate(key, today()) : t.date
      };
      const base = drafts.get(t.id)?.base ?? t.title;
      if (base !== t.title) {
        $('catch-status').textContent = 'Texten har ändrats på en annan enhet. Din text finns kvar i fältet. Kontrollera och spara igen. Aktuell text: ' + t.title;
        drafts.set(t.id, {
          base: t.title,
          value: input.value
        });
        return;
      }
      setBusy(true);
      row.inert = true;
      try {
        const changed = await perform(op, {
          ...from,
          taskId: t.id,
          title,
          expectedTitle: base,
          expectedDone: false,
          done: true,
          target
        });
        drafts.delete(t.id);
        if (changed) lastCatch = {
          op,
          from,
          to: op === 'move' ? target : from,
          id: t.id,
          before: t.title,
          after: title
        };
        $('catch-status').textContent = op === 'rename' ? 'Texten är sparad.' : op === 'done' ? 'Markerad som gjord.' : key === '?' ? 'Flyttad till Utan datum.' : 'Flyttad till ' + targetLabel(target) + '.';
      } catch (e) {
        $('catch-status').textContent = e.message;
      } finally {
        setBusy(false);
        render();
      }
    };
    input.required = true;
    input.onkeydown = e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        apply('save');
      }
    };
    const save = el('button', 'btn quiet', 'Spara text');
    save.onclick = () => apply('save');
    field.append(save);
    for (const key of ['✓', '0', '1', '2', '3', '7', '?']) {
      if (key === '?' && from.scope === 'undated') continue;
      const label = key === '✓' ? 'Markera som gjord' : key === '?' ? 'Flytta till Utan datum' : 'Flytta till ' + fmtLabel.format(asDate(catchDate(key, now)));
      const b = el('button', 'btn', key);
      b.title = label;
      b.setAttribute('aria-label', label);
      b.onclick = () => apply(key);
      actions.append(b);
    }
  }
}
$('catch-open').onclick = () => {
  const p = $('catch-panel');
  p.hidden = !p.hidden;
  $('catch-open').setAttribute('aria-expanded', String(!p.hidden));
  drawCatch();
};
for (const tab of ['late', 'undated']) $('catch-' + tab).onclick = () => {
  catchTab = tab;
  drawCatch();
};
$('catch-undo').onclick = async () => {
  if (!lastCatch || busy) return;
  const u = lastCatch;
  setBusy(true);
  try {
    await perform(u.op, {
      ...u.to,
      taskId: u.id,
      title: u.before,
      expectedTitle: u.after,
      expectedDone: u.op === 'done',
      done: false,
      target: u.from
    });
    lastCatch = null;
    $('catch-status').textContent = 'Ändringen är ångrad.';
  } catch (e) {
    $('catch-status').textContent = e.message;
  } finally {
    setBusy(false);
    render();
  }
};
let titleEdit = null;
function taskWithPen(control, item) {
  const wrap = el('div', 'taskWithPen'),
    pen = el('button', 'taskPen', '✎');
  pen.type = 'button';
  pen.title = 'Redigera uppgift';
  pen.setAttribute('aria-label', 'Redigera ' + item.title);
  pen.disabled = busy;
  pen.onclick = () => {
    if (busy) return;
    titleEdit = {
      id: item.id,
      from: here(),
      title: item.title,
      done: !!item.done,
      draft: item.title,
      error: ''
    };
    render();
    const input = ui.tasks.querySelector('.taskEditor input');
    input.focus();
    input.select();
  };
  wrap.append(control, pen);
  return wrap;
}
function taskEditor(item) {
  const edit = titleEdit,
    form = el('form', 'taskEditor'),
    input = el('input', 'text'),
    actions = el('div', 'taskEditorActions');
  input.required = true;
  input.maxLength = 140;
  input.value = edit.draft;
  input.disabled = busy;
  input.setAttribute('aria-label', 'Uppgiftstext');
  input.oninput = () => {
    edit.draft = input.value;
    input.setCustomValidity('');
  };
  const save = el('button', 'btn primary', 'Spara'),
    cancel = el('button', 'btn quiet', 'Avbryt');
  save.type = 'submit';
  cancel.type = 'button';
  save.disabled = cancel.disabled = busy;
  function finish() {
    titleEdit = null;
    render();
    Array.from(ui.tasks.querySelectorAll('.taskPen')).find(p => p.closest('li').dataset.task === item.id)?.focus();
  }
  cancel.onclick = () => {
    if (!busy) finish();
  };
  input.onkeydown = e => {
    if (e.key === 'Escape' && !busy) {
      e.preventDefault();
      finish();
    }
  };
  form.onsubmit = async e => {
    e.preventDefault();
    if (busy) return;
    const title = input.value.trim();
    if (!title) {
      input.setCustomValidity('Skriv en uppgiftstext.');
      input.reportValidity();
      return;
    }
    if (title === edit.title) {
      finish();
      return;
    }
    setBusy(true);
    input.disabled = save.disabled = cancel.disabled = true;
    try {
      await perform('rename', {
        taskId: edit.id,
        ...edit.from,
        title,
        expectedTitle: edit.title,
        expectedDone: edit.done
      });
      setBusy(false);
      finish();
      notice('Uppgiftstexten är sparad.');
    } catch (err) {
      setBusy(false);
      edit.error = err.message;
      render();
    }
  };
  actions.append(save, cancel);
  form.append(input, actions);
  if (edit.error) {
    const error = el('p', 'error', edit.error);
    error.setAttribute('role', 'alert');
    form.append(error);
  }
  return form;
}
const updateGoldMenu = embedded ? initGoldMenu({
  today,
  pick: d => scope==='week'||scope==='month' ? periodPick(d) : switchDate(d)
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
  if (titleEdit && !list.some(item => item.id === titleEdit.id)) titleEdit = null;
  const same = date === today(),
    done = list.filter(t => t.done).length,
    pageMax = Math.max(0, Math.ceil(list.length / position.length) - 1);
  page = Math.max(0, Math.min(page, pageMax));
  ui.day.value = date;
  $('weekday').textContent = ['sö', 'må', 'ti', 'on', 'to', 'fr', 'lö'][asDate(date).getUTCDay()];
  $('prev').disabled = !validPlanDate(shifts(date, -1));
  $('next').disabled = !validPlanDate(shifts(date, 1));
  updateGoldMenu?.(scope,scope==='day'?date:cursor,listMode,scope==='week'?weekText(here().date):'');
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
  const shown = list.slice(page * position.length, (page + 1) * position.length);
  ui.pins.replaceChildren(...shown.map((item, i) => {
    const number = page * position.length + i + 1,
      b = el('button', 'pin' + (item.done ? ' isDone' : ''), item.done ? '✓' : number);
    b.type = 'button';
    b.dataset.id = item.id;
    b.setAttribute('aria-label', 'Stopp ' + number + ': ' + item.title + (item.done ? ', klart' : ''));
    b.setAttribute('aria-pressed', String(item.id === selected));
    place(b, position[i]);
    return b;
  }));
  ui.tasks.replaceChildren(...list.map((item, i) => {
    const li = el('li', 'taskLine');
    li.dataset.task = item.id;
    if (titleEdit?.id === item.id && (plain || selected === item.id)) {
      li.append(taskEditor(item));
      return li;
    }
    function appendLinks(){
      if(!Array.isArray(item.materialLinks)||!item.materialLinks.length)return;
      const group=el('div','goldMaterial');
      for(const link of item.materialLinks)group.append(linkIcon(link));
      li.append(group);
    }
    if (plain) {
      const label = el('label', 'plainTask'),
        check = el('input');
      check.type = 'checkbox';
      check.checked = !!item.done;
      check.disabled = busy || unavailable;
      const title = el('span', 'taskName' + (item.done ? ' isChecked' : ''), item.title);
      label.append(check, title);
      li.append(taskWithPen(label, item), moveButton(item));
      appendLinks();
      check.onchange = () => saveDone(item, check.checked, true);
      return li;
    }
    const b = el('button', 'taskButton' + (item.done ? ' completed' : ''));
    b.type = 'button';
    b.dataset.id = item.id;
    b.setAttribute('aria-pressed', String(item.id === selected));
    const icon = el('span', 'taskIcon', item.done ? '✓' : i + 1);
    icon.setAttribute('aria-hidden', 'true');
    b.append(icon, el('span', 'taskName', item.title));
    if (item.done) b.setAttribute('aria-label', item.title + ', klart');
    li.append(item.id === selected ? taskWithPen(b, item) : b, moveButton(item));
    appendLinks();
    return li;
  }));
  const index = t ? list.indexOf(t) : -1,
    onPage = shown.findIndex(x => x.id === selected);
  place(ui.avatar, onPage >= 0 ? position[onPage] : [.09, .84]);
  $('pages').hidden = pageMax === 0;
  $('page-count').textContent = 'Del ' + (page + 1) + ' av ' + (pageMax + 1);
  $('back-page').disabled = !page;
  $('next-page').disabled = page === pageMax;
  $('spot-label').textContent = t ? 'Stopp ' + (index + 1) : 'Vid start';
  $('spot-title').textContent = t ? t.title : list.length ? 'Vart vill du gå?' : 'En tom stig, helt okej.';
  $('spot-detail').textContent = t ? t.done ? '✦ Du hittade ett guldmynt!' : 'När du är klar väntar ett guldmynt.' : list.length ? 'Välj ett stopp på kartan eller i listan.' : 'Lägg till ett stopp om du vill.';
  $('spot-title').parentElement.hidden = plain;
  ui.action.hidden = !t || plain;
  ui.action.textContent = t?.done ? 'Ångra klar' : '✓ Klart! Hämta myntet';
  ui.action.classList.toggle('primary', !t?.done);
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
  if (titleEdit?.id !== id) titleEdit = null;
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
$('show-map').onclick = () => {
  listMode = false;
  if(scope!=='day')return changeScope('day');
  render();
};
$('show-list').onclick = () => {
  listMode = true;
  if(scope!=='day')return changeScope('day');
  render();
};
ui.day.addEventListener('change', () => switchDate(ui.day.value));
$('prev').onclick = () => switchDate(shifts(date, -1));
$('next').onclick = () => switchDate(shifts(date, 1));
$('today').onclick = () => switchDate(today());
$('undated').onclick = () => changeScope('undated');
$('back-page').onclick = () => {
  page--;
  render();
};
$('next-page').onclick = () => {
  page++;
  render();
};
ui.audio.onclick = () => {
  sound = !sound;
  storeLocal(audioStorage, sound ? 'on' : 'off');
  updateSound();
  if (sound) unlockSound();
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
      if(embedded)requestAnimationFrame(()=>{
        const row=Array.from(ui.tasks.children).find(li=>li.dataset.task===item.id);
        const point=Array.from(ui.pins.children).find(b=>b.dataset.id===item.id);
        sparkle(row?.querySelector('input[type=checkbox]')||point||row);
      });
      const i = view().findIndex(t => t.id === item.id) - page * position.length;
      if (!quiet && target.scope === 'day' && target.date === date && i >= 0 && i < position.length) reward(position[i]);
      notice(target.scope !== 'day' ? 'Uppgiften är klar.' : quiet ? 'Klart! Ett guldmynt i Guldstigen.' : 'Pling! Ett guldmynt och 10 poäng.');
    } else if (value) notice('Uppgiften är öppen igen.');else notice('Uppgiftens status var redan uppdaterad.');
  } catch (e) {
    notice(e.message, true);
  } finally {
    setBusy(false);
    render();
  }
}
;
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
    drafts.clear();
    lastCatch = null;
    $('catch-status').textContent = '';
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
  drafts.clear();
  lastCatch = null;
  $('catch-status').textContent = '';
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
if (embedded) {
  window.addEventListener('message', e => {
    const m = e.data;
    if (e.origin !== location.origin || e.source !== parent || m?.channel !== channel) return;
    if (m.type === 'snapshot') {
      if (bridgeConnected !== !!m.connected) {
        drafts.clear();
        lastCatch = null;
        $('catch-status').textContent = '';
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
    if (m.type === 'result') {
      const p = pending.get(m.id);
      if (!p) return;
      clearTimeout(p.timer);
      pending.delete(m.id);
      if (m.error) p.reject(Error(m.error));else p.resolve(m.value);
    }
  });
  // Let Veckovyn own scrolling once the frame fits the complete list.
  const main = document.querySelector('main');
  const root = document.documentElement;
  main.style.display = 'flow-root'; // include first/last child margins
  let lastHeight = 0;
  function reportHeight() {
    const height = Math.ceil(Math.max(main.getBoundingClientRect().height, main.scrollHeight)) + 2;
    const available = root.clientHeight;
    if (!available || height <= 2) {
      lastHeight = 0;
      return;
    }
    // Keep a scrollable fallback if the host cannot resize the frame.
    const overflow = available >= height - 2 ? 'hidden' : 'auto';
    if (root.style.overflowY !== overflow) root.style.overflowY = overflow;
    if (height !== lastHeight) {
      lastHeight = height;
      post('height', { height });
    }
  }
  new ResizeObserver(reportHeight).observe(main);
  window.addEventListener('resize', reportHeight);
  window.addEventListener('pageshow', reportHeight);
  post('ready');
  reportHeight();
}
updateSound();
render();
