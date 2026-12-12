import { state } from './state.js';
import { $, category, editable, kindOf, labelOf, lock, option, role, roles, status, weekdays, workLabels } from './ui.js';
import { dateLabel, dateRange, hh, minutes, parseWeek } from './core/dates.js';
import { applyLog, blockTaskList, taskDrafts, taskRecords } from './timelog.js';
import { assertPrivate, explain, github, read, saveBlockAndTasks, urlOf, valid } from './storage.js';
import { overlap, validPlacement } from './placement.js';
import { bytes } from './core/github.js';
import { render } from './week.js';

function open(id) {
  const b = state.data?.blocks.find(x => x.id === id);
  if (state.busy || !b || b.category === 'buffer') return;
  state.active = {
    id,
    done: !!b.done,
    comment: typeof b.comment === 'string' ? b.comment : '',
    editable: editable(b),
    date: b.date,
    start: b.start,
    end: b.end,
    workKind: kindOf(b)
  };
  $('planEditor').hidden = !state.active.editable;
  if (state.active.editable) {
    const dates = dateRange(parseWeek(state.current));
    $('editDay').replaceChildren(...dates.map((d, i) => option(d, weekdays[i] + ' ' + dateLabel(d))));
    const opts = (base, value) => [...new Set([...Array.from({
      length: 96
    }, (_, i) => hh((i + base) * 15)), value])].sort().map(t => option(t));
    $('editStart').replaceChildren(...opts(0, b.start));
    $('editEnd').replaceChildren(...opts(1, b.end));
    $('editDay').value = b.date;
    $('editStart').value = b.start;
    $('editEnd').value = b.end;
    $('editKind').value = state.active.workKind;
  }
  $('blockTag').className = 'tag ' + category(b);
  $('blockTag').textContent = [state.active.editable ? workLabels[kindOf(b)] : roles[role(b)], labelOf(category(b))].filter((v, i, a) => a.indexOf(v) === i).join(' · ');
  $('blockTitle').textContent = b.title;
  $('blockTime').textContent = dateLabel(b.date) + ' · ' + (b.start ? b.start + '–' + b.end : 'Inget klockslag');
  const meta = [b.detail, b.courseCode ? 'Kurs: ' + b.courseCode : null, b.lessonId ? 'Lektions-ID: ' + b.lessonId : null, b.source ? 'Källa: ' + b.source : null].filter(Boolean);
  $('blockInfo').textContent = meta.join(' · ');
  $('blockLink').hidden = true;
  $('blockLink').removeAttribute('href');
  try {
    const u = new URL(b.url);
    if (u.protocol === 'https:' && ['app.notion.com', 'www.notion.so', 'notion.so'].includes(u.hostname)) {
      $('blockLink').href = u.href;
      $('blockLink').hidden = false;
    }
  } catch {}
  $('done').checked = state.active.done;
  $('comment').value = state.active.comment;
  $('editor').hidden = false;
  $('editMessage').textContent = '';
  blockTaskList(b);
  $('detail').showModal();
}
function changes() {
  if (!state.active) return {};
  const form = {
    done: $('done').checked,
    comment: $('comment').value
  };
  if (state.active.editable) Object.assign(form, {
    date: $('editDay').value,
    start: $('editStart').value,
    end: $('editEnd').value,
    workKind: $('editKind').value
  });
  const patch = Object.fromEntries(Object.entries(form).filter(([k, v]) => v !== state.active[k]));
  if (['date', 'start', 'end'].some(k => Object.hasOwn(patch, k))) Object.assign(patch, {
    date: form.date,
    start: form.start,
    end: form.end
  });
  return patch;
}
function close() {
  if (!state.busy && (!Object.keys(changes()).length && !taskDrafts('editTaskRows').length || confirm('Stäng utan att spara ändringarna?'))) $('detail').close();
}
async function save() {
  if (state.busy || !state.active || $('editor').hidden) return;
  const patch = changes(),
    block = state.data?.blocks.find(x => x.id === state.active.id),
    titles = taskDrafts('editTaskRows');
  if (titles.length && block?.origin === 'log') {
    const tasks = taskRecords(titles, block);
    lock(true);
    $('editMessage').textContent = 'Sparar …';
    try {
      const result = await saveBlockAndTasks(block, tasks, {
        addBlock: false,
        patch,
        base: state.active
      });
      $('detail').close();
      applyLog(result, tasks);
    } catch (e) {
      $('editMessage').textContent = explain(e, 'save');
    } finally {
      lock(false);
    }
    return;
  }
  if (!Object.keys(patch).length) {
    $('detail').close();
    return;
  }
  return persistBlock(state.active.id, state.active, patch, true);
}
async function persistBlock(id, base, patch, fromDialog) {
  if (state.busy) return;
  const report = (s, err = false) => {
    if (fromDialog) $('editMessage').textContent = s;else status(s, err);
  };
  const moved = Object.hasOwn(patch, 'date'),
    changedType = Object.hasOwn(patch, 'workKind');
  if (moved && !validPlacement(patch.date, patch.start, patch.end)) {
    report('Välj giltiga tider i 15-minuterssteg. Ett block måste vara minst 15 minuter.', true);
    return;
  }
  if (changedType && !['plan', 'grading'].includes(patch.workKind)) return;
  const fields = Object.keys(patch);
  lock(true);
  report('Sparar …');
  try {
    await assertPrivate();
    for (let attempt = 0; attempt < 3; attempt++) {
      const latest = await read(state.current),
        block = latest.doc.blocks.find(b => b.id === id);
      if (!block) throw new Error('Blocket finns inte längre i senaste versionen. Hämta om veckan.');
      if ((moved || changedType) && !editable(block)) throw new Error('Det går inte att ändra tiden eller typen för en fast bokning.');
      for (const k of fields) {
        const remote = k === 'done' ? !!block.done : k === 'comment' ? block.comment || '' : k === 'workKind' ? kindOf(block) : block[k];
        if (remote !== base[k] && remote !== patch[k]) throw new Error('Samma fält har ändrats på en annan enhet. ' + (fromDialog ? 'Dina ändringar finns kvar här. Kopiera eventuell kommentar innan du stänger. ' : '') + 'Hämta senaste veckan och försök igen.');
      }
      if (moved && overlap(latest.doc.blocks, patch.date, minutes(patch.start), minutes(patch.end), id)) throw new Error('Tiden är upptagen. Välj en ledig plats.');
      Object.assign(block, patch);
      valid(latest.doc, state.current);
      try {
        await github(urlOf(state.current), 'PUT', {
          message: 'Uppdatera veckoplan ' + state.current,
          branch: 'main',
          sha: latest.sha,
          content: bytes(JSON.stringify(latest.doc, null, 2) + '\n')
        });
        state.data = latest.doc;
        state.loadedTable = false;
        if (fromDialog) $('detail').close();
        render();
        status('Sparat i privata GitHub.');
        return;
      } catch (e) {
        if (attempt < 2 && (e.code === 409 || e.code === 422)) {
          const newer = await read(state.current);
          if (newer.sha !== latest.sha) continue;
        }
        throw e;
      }
    }
  } catch (e) {
    report(explain(e, 'save'), true);
  } finally {
    lock(false);
  }
}
function initEditor() {
  $('close').onclick = close;
  $('detail').addEventListener('cancel', e => {
    e.preventDefault();
    close();
  });
  $('detail').addEventListener('close', () => {
    $('comment').value = '';
    $('blockInfo').textContent = '';
    state.active = null;
  });
  $('save').onclick = save;
}

export { initEditor, open, persistBlock };
