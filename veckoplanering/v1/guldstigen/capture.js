import { $, el } from './dom.js';
import { localDate as today } from '../veckoplanering/core/dates.js';
import { shifts, asDate, targetLabel, fmtLabel, catchDate, periodEnd } from './calendar.js';

export function initCapture({ currentDoc, loadingMessage, isBusy, setBusy, perform, render }) {
  let catchTab = 'late',
    lastCatch = null;
  const drafts = new Map();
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
    const message = loadingMessage();
    if (message) {
      rows.textContent = message;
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
        if (isBusy()) return;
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
  $('catch-open').onclick = toggleCatch;
  function toggleCatch() {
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
    if (!lastCatch || isBusy()) return;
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

  function resetCapture() {
    drafts.clear();
    lastCatch = null;
    $('catch-status').textContent = '';
  }
  return { drawCatch, toggleCatch, resetCapture };
}
