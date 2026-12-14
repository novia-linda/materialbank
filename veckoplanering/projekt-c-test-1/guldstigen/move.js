import { $, el } from './dom.js';
import { localDate as today, validPlanDate } from '../veckoplanering/core/dates.js';
import { targetOK } from '../veckoplanering/core/tasks.js';
import { asDate, shifts, fmtLabel, monthFmt, periodDate, targetLabel, catchDate } from './calendar.js';

export function initMove({ here, isBusy, allowMove, setBusy, perform, render, notice }) {
  let moving = null, moveInvoker = null;
  function moveButton(item) {
    const b = el('button', 'btn quiet taskMove', 'Flytta');
    b.type = 'button';
    b.disabled = isBusy() || !allowMove();
    b.setAttribute('aria-label', 'Flytta ' + item.title);
    b.onclick = () => openMove(item, b);
    return b;
  }
  function openMove(task, button) {
    moving = {
      task,
      from: here()
    };
    moveInvoker = button;
    $('move-task').textContent = task.title;
    $('move-scope').value = moving.from.scope === 'undated' ? 'day' : moving.from.scope;
    $('move-error').textContent = '';
    setMoveInput(moving.from.date || today());
    $('move').showModal();
    $('move-scope').focus();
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
    const offsets = $('move-offsets');
    offsets.replaceChildren();
    if (kind === 'day') for (let n = 0; n <= 7; n++) {
      const key = String(n),
        target = catchDate(key, today()),
        button = el('button', 'btn', key);
      button.type = 'button';
      button.title = (n === 7 ? 'En kalendervecka' : n === 0 ? 'Idag' : n + ' arbetsdagar') + ' · ' + dotted(target);
      button.setAttribute('aria-label', button.title);
      button.onclick = () => {
        if (isBusy()) return;
        setMoveInput(catchDate(key, today()));
        $('move-form').requestSubmit();
      };
      offsets.append(button);
    }
    if (kind === 'day') {
      const button = el('button', 'btn', '?');
      button.type = 'button';
      button.title = 'Flytta till Utan datum';
      button.setAttribute('aria-label', button.title);
      button.onclick = () => {
        if (isBusy()) return;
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
    if (!isBusy()) $('move').close();
  };
  $('move').addEventListener('cancel', e => {
    if (isBusy()) e.preventDefault();
  });
  $('move').addEventListener('close', () => {
    const { scope } = here();
    moving = null;
    (moveInvoker?.isConnected ? moveInvoker : $(scope === 'undated' ? 'undated' : 'scope-' + scope)).focus({
      preventScroll: true
    });
    moveInvoker = null;
  });
  $('move-form').onsubmit = async e => {
    e.preventDefault();
    if (!moving || isBusy()) return;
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
  return moveButton;
}
