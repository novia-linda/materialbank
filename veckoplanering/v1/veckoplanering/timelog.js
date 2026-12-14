import { $, labels, lock, node, option, status, weekdays, workLabels } from './ui.js';
import { courseChoices, fillCourses, loadCourses, syncCourseFields } from './courses.js';
import { canLog } from './week-menu.js';
import { state } from './state.js';
import { localDate, dateLabel, dayMs, hh, iso, minutes, parseWeek } from './core/dates.js';
import { changeTodo, goldSnapshot } from './gold.js';
import { render } from './week.js';
import { overlap, validPlacement } from './placement.js';
import { assertPrivate, explain, github, readWeekForLog, saveBlockAndTasks, urlOf, valid } from './storage.js';
import { bytes } from './core/github.js';

function setMeetingMode(on) {
  $('timeMode').setAttribute('aria-pressed', String(!on));
  $('meetingMode').setAttribute('aria-pressed', String(on));
  $('meetingNameField').hidden = $('meetingCategoryField').hidden = !on;
  $('meetingName').required = on;
  $('timeCategory').hidden = $('logTaskRows').closest('fieldset').hidden = on;
  $('logSave').textContent = on ? 'Spara bokning' : 'Spara i GitHub';
  syncCourseFields(false);
  if (on) {
    fillCourses();
    void loadCourses();
  }
}
function openLog(day, start, end) {
  return openEntry({day, start, end});
}
export function openEntry({day, start, end, meeting = false} = {}) {
  if (!canLog()) return;
  const p = parseWeek(state.current);
  const dates = Array.from({
    length: 7
  }, (_, i) => iso(new Date(p.start + i * dayMs)));
  $('logDay').replaceChildren(...dates.map((d, i) => option(d, weekdays[i] + ' ' + dateLabel(d))));
  $('logStart').replaceChildren(...Array.from({
    length: 96
  }, (_, i) => option(hh(i * 15))));
  $('logEnd').replaceChildren(...Array.from({
    length: 96
  }, (_, i) => option(hh((i + 1) * 15))));
  const todayText = localDate();
  $('logDay').value = day || (dates.includes(todayText) ? todayText : dates[0]);
  $('logStart').value = hh(start ?? 480);
  $('logEnd').value = hh(end ?? 495);
  $('logType').value = 'admin';
  $('logComment').value = '';
  $('logMessage').textContent = '';
  $('logTaskRows').replaceChildren();
  $('customCourse').value = '';
  $('logWork').value = 'plan';
  fillCourses('');
  syncCourseFields(false);
  $('meetingName').value = '';
  $('meetingCategory').value = 'other';
  setMeetingMode(meeting);
  $('logDialog').showModal();
}
function closeLog() {
  if (state.busy) return;
  if (($('meetingName').value || $('logComment').value || taskDrafts('logTaskRows').length) && !confirm('Stäng utan att spara uppgifterna och kommentaren?')) return;
  $('logDialog').close();
}
function addTaskField(id) {
  if (state.busy) return;
  const rows = $(id);
  if (rows.children.length >= 25) return;
  const row = node('div', 'taskInputRow'),
    check = node('input'),
    text = node('input', 'input'),
    remove = node('button', '', '×');
  check.type = 'checkbox';
  check.setAttribute('aria-label', 'Markera den nya uppgiften som gjord');
  text.type = 'text';
  text.maxLength = 140;
  text.placeholder = 'Vad vill du göra?';
  text.autocomplete = 'off';
  text.setAttribute('aria-label', 'Ny uppgift');
  text.oninput = () => check.setAttribute('aria-label', text.value.trim() ? 'Markera som gjord: ' + text.value.trim() : 'Markera den nya uppgiften som gjord');
  remove.type = 'button';
  remove.setAttribute('aria-label', 'Ta bort uppgiftsfältet');
  remove.onclick = () => {
    if (!state.busy) row.remove();
  };
  row.append(check, text, remove);
  rows.append(row);
  text.focus();
}
function taskDrafts(id) {
  return [...$(id).children].map(row => ({
    title: row.querySelector('input[type=text]').value.trim(),
    done: row.querySelector('input[type=checkbox]').checked
  })).filter(t => t.title);
}
function blockTaskList(b) {
  $('blockTasks').hidden = b.origin !== 'log';
  $('editTaskRows').replaceChildren();
  paintAttached(b);
}
function paintAttached(b) {
  const slot = $('attachedNow');
  slot.replaceChildren();
  if (!b || b.origin !== 'log') return;
  if (!state.todoDoc) {
    slot.append(node('small', '', 'Uppgifter hämtas från Guldstigen när listan är ansluten.'));
    return;
  }
  for (const t of state.todoDoc.tasks.filter(t => t.blockId === b.id && t.date === b.date)) {
    const label = node('label', 'todoTask'),
      box = node('input');
    box.type = 'checkbox';
    box.checked = !!t.done;
    box.onchange = async () => {
      const want = box.checked;
      box.checked = !!t.done;
      try {
        await changeTodo({
          operation: 'done',
          taskId: t.id,
          date: t.date,
          done: want
        });
        $('editMessage').textContent = want ? 'Uppgiften är klar.' : 'Uppgiften är öppen igen.';
      } catch (e) {
        $('editMessage').textContent = e.message;
      }
    };
    label.append(box, node('span', '', t.title));
    slot.append(label);
  }
}
function taskRecords(drafts, block) {
  return drafts.map(({
    title,
    done
  }) => ({
    id: crypto.randomUUID(),
    date: block.date,
    title,
    done,
    blockId: block.id
  }));
}
function applyLog(result, tasks) {
  state.data = result.week;
  state.missingWeek = null;
  state.loadedTable = false;
  if (result.todo) {
    state.todoPending++;
    state.todoDoc = result.todo;
    state.todoError = '';
    goldSnapshot();
  }
  render();
  status(tasks.length ? 'Sparat. Uppgifterna finns också i Guldstigen.' : 'Tiden är loggad i privata GitHub.');
}
async function saveLog() {
  if (state.busy || !state.token || !state.data && state.missingWeek !== state.current) return;
  const date = $('logDay').value,
    start = $('logStart').value,
    end = $('logEnd').value,
    k = $('logType').value,
    kind = $('logWork').value;
  const meeting = !$('meetingCategoryField').hidden,
    group = $('meetingCategory').value;
  const meetingCourse = courseChoices().find(c => 'course:' + c.code === group);
  const a = minutes(start),
    b = minutes(end),
    comment = $('logComment').value.trim(),
    titles = meeting ? [] : taskDrafts('logTaskRows');
  const fail = s => {
    $('logMessage').textContent = s;
  };
  if (!validPlacement(date, start, end) || !['admin', 'digi', 'course'].includes(k)) {
    fail('Välj en starttid och en senare sluttid i 15-minuterssteg.');
    return;
  }
  const choice = k === 'course' && ($('logCourse').value === 'custom' ? {
    name: $('customCourse').value.trim()
  } : courseChoices().find(c => c.code === $('logCourse').value));
  if (!meeting && k === 'course' && (!choice?.name || !['plan', 'grading'].includes(kind))) {
    fail('Välj en kurs eller skriv ett kursnamn.');
    return;
  }
  if (meeting && !$('meetingName').value.trim()) {
    fail('Skriv en rubrik för mötet.');
    return;
  }
  const block = meeting ? {
    id: 'meeting-' + crypto.randomUUID(),
    date,
    start,
    end,
    category: 'booked',
    origin: 'meeting',
    title: $('meetingName').value.trim(),
    done: false,
    comment,
    meetingCategory: group,
    detail: meetingCourse?.name || (group === 'private' ? 'Privat' : 'Övrigt'),
    ...(meetingCourse ? {
      courses: [meetingCourse],
      courseCode: meetingCourse.code
    } : {})
  } : {
    id: 'log-' + crypto.randomUUID(),
    date,
    start,
    end,
    category: choice ? 'other' : k,
    title: choice ? choice.name + ' · ' + workLabels[kind] : labels[k],
    detail: 'Efterhandsloggad tid',
    done: true,
    comment,
    origin: 'log',
    ...(choice ? {
      workKind: kind,
      courseName: choice.name,
      ...(choice.code ? {
        courseCode: choice.code,
        courses: [choice]
      } : {})
    } : {})
  };
  const tasks = taskRecords(titles, block);
  lock(true);
  fail('Sparar …');
  try {
    let result;
    if (tasks.length) result = await saveBlockAndTasks(block, tasks, {
      addBlock: true
    });else {
      await assertPrivate();
      for (let i = 0; i < 3; i++) {
        const latest = await readWeekForLog();
        if (overlap(latest.doc.blocks, date, a, b)) throw Error('Tiden överlappar ett annat block. Välj en ledig tid.');
        latest.doc.blocks.push(block);
        valid(latest.doc, state.current);
        try {
          await github(urlOf(state.current), 'PUT', {
            message: (meeting ? 'Boka möte ' : 'Logga arbetstid ') + state.current,
            branch: 'main',
            ...(latest.sha ? {
              sha: latest.sha
            } : {}),
            content: bytes(JSON.stringify(latest.doc, null, 2) + '\n')
          });
          result = {
            week: latest.doc
          };
          break;
        } catch (e) {
          if (i === 2 || ![409, 422].includes(e.code)) throw e;
          if ((await readWeekForLog()).sha === latest.sha) throw e;
        }
      }
    }
    $('logDialog').close();
    applyLog(result, tasks);
    if (meeting) status('Bokningen är sparad i veckovyn.');
  } catch (e) {
    fail(explain(e, 'save'));
  } finally {
    lock(false);
  }
}
function initTimelog() {
  $('timeMode').onclick = () => setMeetingMode(false);
  $('meetingMode').onclick = () => setMeetingMode(true);
  $('logType').onchange = () => syncCourseFields();
  $('logCourse').onchange = () => syncCourseFields(false);
  $('logTaskPlus').onclick = () => addTaskField('logTaskRows');
  $('editTaskPlus').onclick = () => addTaskField('editTaskRows');
  $('logOpen').onclick = $('emptyLog').onclick = () => openLog();
  $('logClose').onclick = closeLog;
  $('logDialog').addEventListener('cancel', e => {
    e.preventDefault();
    closeLog();
  });
  $('logDialog').addEventListener('close', () => {
    $('logComment').value = '';
  });
  $('logForm').addEventListener('submit', e => {
    e.preventDefault();
    return saveLog();
  });
}

export { applyLog, blockTaskList, initTimelog, openLog, paintAttached, taskDrafts, taskRecords };
